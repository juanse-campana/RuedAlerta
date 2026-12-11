"""Cliente MQTT 3.1.1 minimo en Python estandar (respaldo cuando falta paho-mqtt).

Implementa CONNECT (con Last Will), CONNACK, PUBLISH (QoS 0/1), PUBACK,
SUBSCRIBE, SUBACK, PINGREQ/PINGRESP y DISCONNECT sobre sockets TCP.
"""

from __future__ import annotations

import socket
import struct
import threading
import time
from typing import Callable, Optional, Tuple


def _encode_str(text: str) -> bytes:
    raw = text.encode("utf-8")
    return struct.pack("!H", len(raw)) + raw


def _encode_varint(n: int) -> bytes:
    out = bytearray()
    while True:
        digit = n % 128
        n //= 128
        if n > 0:
            digit |= 0x80
        out.append(digit)
        if n == 0:
            break
    return bytes(out)


def _recv_exact(sock: socket.socket, n: int) -> bytes:
    buf = bytearray()
    while len(buf) < n:
        chunk = sock.recv(n - len(buf))
        if not chunk:
            raise ConnectionError("socket cerrado por el broker")
        buf.extend(chunk)
    return bytes(buf)


def _recv_packet(sock: socket.socket) -> Tuple[int, bytes]:
    first = _recv_exact(sock, 1)[0]
    mult = 1
    rem_len = 0
    while True:
        encoded = _recv_exact(sock, 1)[0]
        rem_len += (encoded & 127) * mult
        if (encoded & 128) == 0:
            break
        mult *= 128
    body = _recv_exact(sock, rem_len) if rem_len > 0 else b""
    return first, body


class SimpleMQTTClient:
    """Cliente MQTT 3.1.1 basico para ejecutar pruebas en host sin paho-mqtt."""

    def __init__(self, client_id: str, clean_session: bool = True) -> None:
        self.client_id = client_id
        self.clean_session = clean_session
        self.on_connect: Optional[Callable[[int], None]] = None
        self.on_message: Optional[Callable[[str, bytes], None]] = None
        self.on_disconnect: Optional[Callable[[Optional[Exception]], None]] = None

        self._sock: Optional[socket.socket] = None
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self._pkt_id = 0
        self._will: Optional[Tuple[str, bytes, int, bool]] = None
        self._auth: Optional[Tuple[str, str]] = None
        self._connected = False

    def set_last_will(self, topic: str, payload: bytes | str, qos: int = 1, retain: bool = True) -> None:
        raw = payload.encode("utf-8") if isinstance(payload, str) else payload
        self._will = (topic, raw, qos, retain)

    def username_pw_set(self, username: str, password: str = "") -> None:
        self._auth = (username, password)

    def _next_pkt_id(self) -> int:
        self._pkt_id = (self._pkt_id % 65535) + 1
        return self._pkt_id

    def connect(self, host: str, port: int = 1883, keepalive: int = 30, timeout: float = 5.0) -> int:
        sock = socket.create_connection((host, port), timeout=timeout)
        sock.settimeout(1.0)
        flags = 0x02 if self.clean_session else 0x00
        payload = bytearray(_encode_str(self.client_id))

        if self._will:
            w_topic, w_msg, w_qos, w_retain = self._will
            flags |= 0x04 | ((w_qos & 0x03) << 3) | (0x20 if w_retain else 0x00)
            payload.extend(_encode_str(w_topic))
            payload.extend(struct.pack("!H", len(w_msg)) + w_msg)

        if self._auth:
            user, pwd = self._auth
            flags |= 0xC0
            payload.extend(_encode_str(user))
            payload.extend(_encode_str(pwd))

        var_hdr = _encode_str("MQTT") + bytes([4, flags]) + struct.pack("!H", keepalive)
        rem = var_hdr + bytes(payload)
        sock.sendall(bytes([0x10]) + _encode_varint(len(rem)) + rem)

        hdr, body = _recv_packet(sock)
        if (hdr & 0xF0) != 0x20 or len(body) < 2:
            sock.close()
            raise ConnectionError("respuesta CONNACK invalida")
        rc = body[1]
        if rc != 0:
            sock.close()
            raise ConnectionError(f"CONNACK rechazado rc={rc}")

        self._sock = sock
        self._connected = True
        self._keepalive = keepalive
        if self.on_connect:
            self.on_connect(rc)
        return rc

    def subscribe(self, topic: str, qos: int = 1) -> None:
        if not self._sock:
            raise ConnectionError("no conectado")
        pid = self._next_pkt_id()
        body = struct.pack("!H", pid) + _encode_str(topic) + bytes([qos & 0x03])
        with self._lock:
            self._sock.sendall(bytes([0x82]) + _encode_varint(len(body)) + body)

    def publish(self, topic: str, payload: bytes | str, qos: int = 1, retain: bool = False) -> bool:
        if not self._sock or not self._connected:
            return False
        raw = payload.encode("utf-8") if isinstance(payload, str) else payload
        flags = 0x30 | ((qos & 0x03) << 1) | (0x01 if retain else 0x00)
        body = bytearray(_encode_str(topic))
        if qos > 0:
            body.extend(struct.pack("!H", self._next_pkt_id()))
        body.extend(raw)
        pkt = bytes([flags]) + _encode_varint(len(body)) + bytes(body)
        try:
            with self._lock:
                self._sock.sendall(pkt)
            return True
        except OSError:
            self._connected = False
            return False

    def loop_start(self) -> None:
        self._stop.clear()
        self._thread = threading.Thread(target=self._loop, daemon=True)
        self._thread.start()

    def _loop(self) -> None:
        last_ping = time.monotonic()
        while not self._stop.is_set() and self._sock:
            try:
                now = time.monotonic()
                if now - last_ping >= max(5.0, self._keepalive * 0.5):
                    with self._lock:
                        if self._sock:
                            self._sock.sendall(b"\xC0\x00")
                    last_ping = now
                try:
                    hdr, body = _recv_packet(self._sock)
                except socket.timeout:
                    continue
                ptype = hdr & 0xF0
                if ptype == 0x30:
                    qos = (hdr >> 1) & 0x03
                    tlen = struct.unpack("!H", body[:2])[0]
                    topic = body[2 : 2 + tlen].decode("utf-8")
                    pos = 2 + tlen
                    pid = None
                    if qos > 0:
                        pid = struct.unpack("!H", body[pos : pos + 2])[0]
                        pos += 2
                    msg_bytes = body[pos:]
                    if qos == 1 and pid is not None:
                        with self._lock:
                            if self._sock:
                                self._sock.sendall(b"\x40\x02" + struct.pack("!H", pid))
                    if self.on_message:
                        self.on_message(topic, msg_bytes)
            except Exception as exc:
                self._connected = False
                if not self._stop.is_set() and self.on_disconnect:
                    self.on_disconnect(exc)
                break

    def disconnect(self) -> None:
        self._stop.set()
        self._connected = False
        if self._sock:
            try:
                with self._lock:
                    self._sock.sendall(b"\xE0\x00")
            except OSError:
                pass
            try:
                self._sock.close()
            except OSError:
                pass
            self._sock = None
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=1.0)

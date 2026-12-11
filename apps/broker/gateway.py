"""Gateway IoT RuedAlerta (S6 + S7).

Recibe telemetria y estado de multiples nodos ESP32 por MQTT, valida identidad
contra el inventario NODOS, mantiene estado ONLINE/SLEEPING/OFFLINE sin marcar
como caidos a los nodos dormidos, aplica reglas locales de alerta, traduce con
metadatos hacia el broker local y respalda en pendientes.jsonl si Mosquitto cae.
"""

from __future__ import annotations

import argparse
from collections import deque
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import signal
import sys
import time
from typing import Any, Callable, Dict, List, Optional, Tuple


# Inventario autorizado de nodos (S7: al menos 3 nodos con su usuario y TTL)
DEFAULT_NODOS: Dict[str, Dict[str, Any]] = {
    "M1": {"user": "jcampana", "moto": "Moto-01", "ttl_s": 15, "sleep_expected": False},
    "M2": {"user": "rrios", "moto": "Moto-02", "ttl_s": 15, "sleep_expected": False},
    "M3": {"user": "egonzalez", "moto": "Moto-03", "ttl_s": 45, "sleep_expected": True},
}


def utc_iso(ts: Optional[float] = None) -> str:
    dt = datetime.fromtimestamp(ts if ts is not None else time.time(), tz=timezone.utc)
    return dt.isoformat(timespec="seconds").replace("+00:00", "Z")


def regla_local(d: Dict[str, Any]) -> Optional[str]:
    """Evalua deteccion local inmediata (caida, movimiento no autorizado o bateria)."""
    lat = float(d.get("lat", 0.0))
    lon = float(d.get("lon", 0.0))
    caida = int(d.get("caida", 0))
    mov = int(d.get("mov_no_auth", 0))
    incl = float(d.get("incl_deg", 0.0))
    accel = float(d.get("accel_g", 1.0))
    bat_mv = int(d.get("bat_mv", 12350))

    if caida == 1 or incl >= 55.0 or accel >= 2.2:
        return f"posible caida en {lat:.5f}, {lon:.5f} (incl={incl:.1f}deg, accel={accel:.2f}g)"
    if mov == 1:
        return f"movimiento no autorizado en {lat:.5f}, {lon:.5f}"
    if bat_mv < 11500:
        return f"bateria baja ({bat_mv} mV) en {lat:.5f}, {lon:.5f}"
    return None


class RuedAlertaGateway:
    """Nucleo logico del gateway desacoplado del transporte para facilitar pruebas."""

    def __init__(
        self,
        nodos: Optional[Dict[str, Dict[str, Any]]] = None,
        gateway_id: str = "gw-ruedalerta-g4",
        pending_path: str | Path = "pendientes.jsonl",
        strict_user_match: bool = True,
        max_seen_events: int = 500,
    ) -> None:
        self.nodos = nodos or {k: dict(v) for k, v in DEFAULT_NODOS.items()}
        self.gateway_id = gateway_id
        self.pending_path = Path(pending_path)
        self.strict_user_match = strict_user_match
        self._seen_order: deque[str] = deque(maxlen=max_seen_events)
        self._seen_set: set[str] = set()
        self.state: Dict[str, Dict[str, Any]] = {
            nid: {
                "status": "INIT",
                "last_seen": None,
                "last_seq": None,
                "client_id": None,
                "sleep_until": None,
                "rx_count": 0,
            }
            for nid in self.nodos
        }

    def _remember_event(self, dedup_key: str) -> bool:
        """Devuelve True si el event_id ya habia sido procesado."""
        if dedup_key in self._seen_set:
            return True
        if len(self._seen_order) == self._seen_order.maxlen:
            oldest = self._seen_order.popleft()
            self._seen_set.discard(oldest)
        self._seen_order.append(dedup_key)
        self._seen_set.add(dedup_key)
        return False

    def validate_node(self, node_id: str, user: Optional[str]) -> Tuple[bool, str]:
        if node_id not in self.nodos:
            return False, f"nodo '{node_id}' no registrado en inventario NODOS"
        expected_user = self.nodos[node_id]["user"]
        if self.strict_user_match and user and user != expected_user:
            return False, f"usuario '{user}' no coincide con propietario '{expected_user}' de {node_id}"
        return True, "ok"

    def process_status(self, payload: Dict[str, Any], now: Optional[float] = None) -> Dict[str, Any]:
        ts = now if now is not None else time.time()
        node_id = str(payload.get("node_id", ""))
        user = payload.get("user")
        ok, reason = self.validate_node(node_id, user)
        if not ok:
            return {"accepted": False, "reason": reason, "node_id": node_id}

        status = str(payload.get("status", "UNKNOWN"))
        st = self.state[node_id]
        st["last_seen"] = ts
        st["client_id"] = payload.get("client_id", st["client_id"])

        if status == "SLEEPING":
            wake_s = int(payload.get("next_wake_s", 15))
            # Margen de tolerancia = ventana de sueno + 15 s para reconexion Wi-Fi/MQTT
            st["status"] = "SLEEPING"
            st["sleep_until"] = ts + wake_s + 15
        elif status == "ONLINE":
            st["status"] = "ONLINE"
            st["sleep_until"] = None
        elif status == "OFFLINE_LWT":
            # Si estaba en ventana esperada de sueno, no degradar a OFFLINE
            if st["sleep_until"] and ts <= st["sleep_until"]:
                st["status"] = "SLEEPING"
            else:
                st["status"] = "OFFLINE_LWT"
        else:
            st["status"] = status

        return {
            "accepted": True,
            "node_id": node_id,
            "status": st["status"],
            "sleep_until": st["sleep_until"],
        }

    def process_telemetry(
        self,
        payload: Dict[str, Any],
        now: Optional[float] = None,
    ) -> Dict[str, Any]:
        ts = now if now is not None else time.time()
        node_id = str(payload.get("node_id", ""))
        user = payload.get("user")
        ok, reason = self.validate_node(node_id, user)
        if not ok:
            return {"accepted": False, "reason": reason, "node_id": node_id}

        seq = payload.get("seq")
        event_id = str(payload.get("event_id", f"{node_id}-{seq}"))
        dedup_key = f"{node_id}:{event_id}"
        is_duplicate = self._remember_event(dedup_key)

        st = self.state[node_id]
        prev_seq = st["last_seq"]
        seq_gap = (seq - prev_seq - 1) if (isinstance(seq, int) and isinstance(prev_seq, int) and seq > prev_seq) else 0

        st["last_seen"] = ts
        st["last_seq"] = seq
        st["status"] = "ONLINE"
        st["sleep_until"] = None
        st["client_id"] = payload.get("client_id")
        st["rx_count"] += 1

        alert_msg = regla_local(payload)
        owner_user = self.nodos[node_id]["user"]

        translated = {
            "gateway_id": self.gateway_id,
            "gateway_rx_at": utc_iso(ts),
            "node_id": node_id,
            "moto": self.nodos[node_id]["moto"],
            "owner_user": owner_user,
            "client_id": payload.get("client_id"),
            "seq": seq,
            "seq_gap": seq_gap,
            "event_id": event_id,
            "duplicate": is_duplicate,
            "node_state": st["status"],
            "sleep_mode": payload.get("sleep_mode", "none"),
            "medicion": {
                "lat": round(float(payload.get("lat", 0.0)), 5),
                "lon": round(float(payload.get("lon", 0.0)), 5),
                "vel_kmh": round(float(payload.get("vel_kmh", 0.0)), 1),
                "accel_g": round(float(payload.get("accel_g", 1.0)), 2),
                "incl_deg": round(float(payload.get("incl_deg", 0.0)), 1),
                "contacto": int(payload.get("contacto", 0)),
                "vibracion": int(payload.get("vibracion", 0)),
                "bat_mv": int(payload.get("bat_mv", 0)),
                "caida": int(payload.get("caida", 0)),
                "mov_no_auth": int(payload.get("mov_no_auth", 0)),
            },
            "alerta": alert_msg,
        }

        out_messages = [
            {
                "topic": f"ruedalerta/v1/gateway/out/{owner_user}/{node_id}/telemetry",
                "payload": translated,
            }
        ]
        if alert_msg and not is_duplicate:
            out_messages.append(
                {
                    "topic": f"ruedalerta/v1/gateway/out/{owner_user}/{node_id}/alerts",
                    "payload": {
                        "gateway_id": self.gateway_id,
                        "gateway_rx_at": translated["gateway_rx_at"],
                        "node_id": node_id,
                        "owner_user": owner_user,
                        "event_id": event_id,
                        "seq": seq,
                        "alerta": alert_msg,
                    },
                }
            )

        return {
            "accepted": True,
            "duplicate": is_duplicate,
            "alert": alert_msg,
            "out_messages": out_messages,
        }

    def check_timeouts(self, now: Optional[float] = None) -> List[str]:
        """Marca OFFLINE solo si expiro ttl_s y NO esta dentro de ventana de sueno."""
        ts = now if now is not None else time.time()
        newly_offline: List[str] = []
        for nid, cfg in self.nodos.items():
            st = self.state[nid]
            if st["last_seen"] is None:
                continue
            if st["status"] == "SLEEPING" and st["sleep_until"] and ts <= st["sleep_until"]:
                continue
            if st["status"] != "OFFLINE" and (ts - st["last_seen"] > cfg["ttl_s"]):
                st["status"] = "OFFLINE"
                newly_offline.append(nid)
        return newly_offline

    def save_pending(self, msg: Dict[str, Any]) -> None:
        self.pending_path.parent.mkdir(parents=True, exist_ok=True)
        with self.pending_path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(msg, ensure_ascii=False) + "\n")

    def flush_pending(self, publisher: Callable[[str, str], bool]) -> int:
        if not self.pending_path.exists():
            return 0
        lines = self.pending_path.read_text(encoding="utf-8").splitlines()
        if not lines:
            return 0
        sent = 0
        remaining: List[str] = []
        for idx, raw in enumerate(lines):
            if not raw.strip():
                continue
            item = json.loads(raw)
            ok = publisher(item["topic"], json.dumps(item["payload"], ensure_ascii=False))
            if ok:
                sent += 1
            else:
                remaining = lines[idx:]
                break
        if remaining:
            self.pending_path.write_text("\n".join(remaining) + "\n", encoding="utf-8")
        else:
            self.pending_path.unlink(missing_ok=True)
        return sent


def run_mqtt_bridge(args: argparse.Namespace) -> None:
    gw = RuedAlertaGateway(pending_path=args.pending)
    downstream_connected = {"ok": False}

    def handle_incoming(topic: str, raw_payload: bytes, publish_downstream: Callable[[str, str], bool]) -> None:
        try:
            payload = json.loads(raw_payload.decode("utf-8"))
        except Exception as exc:
            print(f"[RECHAZADO] JSON invalido en {topic}: {exc}")
            return

        if topic.endswith("/up/status"):
            res = gw.process_status(payload)
            if not res["accepted"]:
                print(f"[RECHAZADO-STATUS] {res['reason']}")
            else:
                print(f"[ESTADO] {res['node_id']} -> {res['status']}")
            return

        res = gw.process_telemetry(payload)
        if not res["accepted"]:
            print(f"[RECHAZADO] {res['reason']} (topic={topic})")
            return

        if res["alert"]:
            print(f"[ALERTA-LOCAL] {payload.get('node_id')}: {res['alert']}")

        for out in res["out_messages"]:
            body = json.dumps(out["payload"], ensure_ascii=False)
            if publish_downstream(out["topic"], body):
                print(f"[ENTREGADO] {out['topic']} seq={payload.get('seq')}")
            else:
                gw.save_pending(out)
                print(f"[PENDIENTE] Guardado en {gw.pending_path} ({out['topic']})")

    try:
        import paho.mqtt.client as mqtt
        has_paho = True
    except ImportError:
        has_paho = False

    stop_flag = {"stop": False}

    def handle_sig(signum, frame):
        stop_flag["stop"] = True

    signal.signal(signal.SIGINT, handle_sig)
    signal.signal(signal.SIGTERM, handle_sig)

    if has_paho:
        def create_client(cid: str) -> Any:
            if hasattr(mqtt, "CallbackAPIVersion"):
                return mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=cid)
            return mqtt.Client(client_id=cid)

        downstream = create_client(f"{gw.gateway_id}-down")
        if args.user and args.password:
            downstream.username_pw_set(args.user, args.password)

        def publish_downstream(topic: str, body: str) -> bool:
            if not downstream_connected["ok"]:
                return False
            info = downstream.publish(topic, body, qos=1)
            return info.rc == mqtt.MQTT_ERR_SUCCESS

        def on_down_connect(client, userdata, flags, reason_code, properties=None):
            rc = getattr(reason_code, "value", reason_code)
            downstream_connected["ok"] = (rc == 0)
            if downstream_connected["ok"]:
                print(f"[DOWNSTREAM] Conectado a {args.down_host}:{args.down_port}")
                flushed = gw.flush_pending(publish_downstream)
                if flushed:
                    print(f"[RECUPERACION] Reenviados {flushed} mensajes desde {gw.pending_path}")
            else:
                print(f"[DOWNSTREAM] Error de conexion rc={rc}")

        def on_down_disconnect(client, userdata, disconnect_flags, reason_code=None, properties=None):
            downstream_connected["ok"] = False
            print(f"[DOWNSTREAM] Desconectado; guardando salidas en {gw.pending_path}")

        downstream.on_connect = on_down_connect
        downstream.on_disconnect = on_down_disconnect
        downstream.reconnect_delay_set(min_delay=1, max_delay=10)
        try:
            downstream.connect(args.down_host, args.down_port, keepalive=30)
        except Exception as exc:
            print(f"[DOWNSTREAM] Broker local aun no disponible ({exc}); iniciando con cola en disco")
        downstream.loop_start()

        upstream = create_client(f"{gw.gateway_id}-up-{os.getpid()}")
        upstream.on_connect = lambda c, u, f, r, p=None: (
            print(f"[UPSTREAM] Conectado a {args.up_host}:{args.up_port}, suscribiendo {args.sub_topic}"),
            c.subscribe(args.sub_topic, qos=1),
        )
        upstream.on_message = lambda c, u, msg: handle_incoming(msg.topic, msg.payload, publish_downstream)
        upstream.reconnect_delay_set(min_delay=1, max_delay=15)
        upstream.connect(args.up_host, args.up_port, keepalive=30)
        upstream.loop_start()
    else:
        from mqtt_fallback import SimpleMQTTClient

        downstream = SimpleMQTTClient(f"{gw.gateway_id}-down")
        if args.user and args.password:
            downstream.username_pw_set(args.user, args.password)

        def publish_downstream(topic: str, body: str) -> bool:
            if not downstream_connected["ok"]:
                return False
            return downstream.publish(topic, body, qos=1)

        def connect_down() -> None:
            try:
                downstream.connect(args.down_host, args.down_port, keepalive=30)
                downstream.loop_start()
                downstream_connected["ok"] = True
                print(f"[DOWNSTREAM] Conectado (fallback) a {args.down_host}:{args.down_port}")
            except Exception as exc:
                downstream_connected["ok"] = False
                print(f"[DOWNSTREAM] Broker local no disponible ({exc}); usando cola en disco")

        downstream.on_disconnect = lambda exc: downstream_connected.__setitem__("ok", False)
        connect_down()

        upstream = SimpleMQTTClient(f"{gw.gateway_id}-up-{os.getpid()}")
        upstream.on_message = lambda topic, raw: handle_incoming(topic, raw, publish_downstream)
        upstream.connect(args.up_host, args.up_port, keepalive=30)
        upstream.subscribe(args.sub_topic, qos=1)
        print(f"[UPSTREAM] Conectado (fallback) a {args.up_host}:{args.up_port}, suscribiendo {args.sub_topic}")
        upstream.loop_start()

    print("Gateway RuedAlerta activo. Ctrl+C para salir.")
    while not stop_flag["stop"]:
        if not has_paho and not downstream_connected["ok"]:
            try:
                downstream.disconnect()
                downstream.connect(args.down_host, args.down_port, keepalive=30)
                downstream.loop_start()
                downstream_connected["ok"] = True
                print(f"[DOWNSTREAM] Reconectado a {args.down_host}:{args.down_port}")
            except Exception:
                pass

        for nid in gw.check_timeouts():
            print(f"[TIMEOUT] Nodo {nid} marcado OFFLINE (supero ttl_s={gw.nodos[nid]['ttl_s']}s)")
        if downstream_connected["ok"] and gw.pending_path.exists():
            flushed = gw.flush_pending(publish_downstream)
            if flushed:
                print(f"[RECUPERACION] Reenviados {flushed} mensajes pendientes")
        time.sleep(1 if not has_paho else 2)

    if has_paho:
        upstream.loop_stop()
    upstream.disconnect()
    if has_paho:
        downstream.loop_stop()
    downstream.disconnect()


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Gateway IoT RuedAlerta S6/S7")
    p.add_argument("--up-host", default="test.mosquitto.org", help="Broker de entrada desde Wokwi")
    p.add_argument("--up-port", type=int, default=1883)
    p.add_argument("--down-host", default="127.0.0.1", help="Broker Mosquitto local en VM")
    p.add_argument("--down-port", type=int, default=1883)
    p.add_argument("--sub-topic", default="ruedalerta/v1/+/nodes/+/up/#")
    p.add_argument("--pending", default="pendientes.jsonl")
    p.add_argument("--user", default=None, help="Usuario MQTT local opcional")
    p.add_argument("--password", default=None, help="Clave MQTT local opcional")
    return p.parse_args()


if __name__ == "__main__":
    run_mqtt_bridge(parse_args())

"""Suite de integracion real en host local para RuedAlerta GPE S7.

Ejecuta contra Mosquitto real (/opt/homebrew/sbin/mosquitto), gateway.py real
y mosquitto_sub real (/opt/homebrew/bin/mosquitto_sub):
  1. 3 nodos simultaneos (M1, M2, M3) + rechazo de M99 + salida mosquitto_sub
  2. Identidad repetida (client_id duplicado) con log real de Mosquitto
  3. Nodo dormido (M3) conservando seq y sin falsos OFFLINE en gateway.py
  4. Reinicio simultaneo de 3 nodos: sin jitter vs con backoff + Full Jitter
  5. Corte y recuperacion de broker local con pendientes.jsonl
"""

from __future__ import annotations

import json
import os
from pathlib import Path
import random
import shutil
import subprocess
import sys
import tempfile
import threading
import time

REPO_ROOT = Path(__file__).resolve().parents[3]
BROKER_DIR = REPO_ROOT / "apps" / "broker"
sys.path.insert(0, str(BROKER_DIR))

from mqtt_fallback import SimpleMQTTClient  # noqa: E402

MOSQUITTO_BIN = "/opt/homebrew/sbin/mosquitto"
MOSQUITTO_SUB_BIN = "/opt/homebrew/bin/mosquitto_sub"

UP_PORT = 11883
DOWN_PORT = 11884


def start_mosquitto(port: int, log_path: Path, conf_dir: Path, wait_s: float = 0.8) -> subprocess.Popen:
    conf_path = conf_dir / f"mosquitto_{port}.conf"
    persist_dir = conf_dir / f"data_{port}"
    persist_dir.mkdir(parents=True, exist_ok=True)
    conf_path.write_text(
        f"listener {port} 127.0.0.1\n"
        "allow_anonymous true\n"
        "persistence true\n"
        f"persistence_location {persist_dir}/\n"
        "log_type error\n"
        "log_type warning\n"
        "log_type notice\n"
        "log_type information\n"
        "connection_messages true\n"
        "log_timestamp true\n",
        encoding="utf-8",
    )
    log_f = log_path.open("w", encoding="utf-8")
    proc = subprocess.Popen(
        [MOSQUITTO_BIN, "-c", str(conf_path)],
        stdout=log_f,
        stderr=subprocess.STDOUT,
        text=True,
    )
    proc._log_file = log_f  # type: ignore[attr-defined]
    time.sleep(wait_s)
    return proc


def stop_proc(proc: subprocess.Popen) -> None:
    if proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            proc.kill()
    log_f = getattr(proc, "_log_file", None)
    if log_f:
        log_f.close()


def wait_for_line(path: Path, needle: str, timeout: float = 8.0) -> bool:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if path.exists() and needle in path.read_text(encoding="utf-8", errors="ignore"):
            return True
        time.sleep(0.15)
    return False


def run_suite(out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    tmp_dir = Path(tempfile.mkdtemp(prefix="ruedalerta_s7_"))
    up_log = out_dir / "01_mosquitto_upstream.log"
    down_log = out_dir / "02_mosquitto_downstream.log"
    gw_log = out_dir / "03_gateway.log"
    sub_log = out_dir / "04_mosquitto_sub.log"
    pending_file = tmp_dir / "pendientes.jsonl"
    rtc_state_file = tmp_dir / "m3_rtc_sim.json"

    up_proc = start_mosquitto(UP_PORT, up_log, tmp_dir)
    down_proc = start_mosquitto(DOWN_PORT, down_log, tmp_dir)

    gw_f = gw_log.open("w", encoding="utf-8")
    gw_proc = subprocess.Popen(
        [
            sys.executable,
            "-u",
            str(BROKER_DIR / "gateway.py"),
            "--up-host",
            "127.0.0.1",
            "--up-port",
            str(UP_PORT),
            "--down-host",
            "127.0.0.1",
            "--down-port",
            str(DOWN_PORT),
            "--pending",
            str(pending_file),
        ],
        stdout=gw_f,
        stderr=subprocess.STDOUT,
        text=True,
    )

    sub_f = sub_log.open("w", encoding="utf-8")
    sub_proc = subprocess.Popen(
        [MOSQUITTO_SUB_BIN, "-h", "127.0.0.1", "-p", str(DOWN_PORT), "-t", "ruedalerta/v1/#", "-v"],
        stdout=sub_f,
        stderr=subprocess.STDOUT,
        text=True,
    )

    try:
        assert wait_for_line(gw_log, "Gateway RuedAlerta activo"), "gateway.py no inicio a tiempo"
        time.sleep(0.6)

        # ----------------------------------------------------------------------
        # PRUEBA B.3: 3 nodos simultaneos (M1, M2, M3) + rechazo de nodo intruso M99
        # ----------------------------------------------------------------------
        nodes_cfg = [
            ("M1", "jcampana", "ruedalerta-240ac4000110-M1", -3.99313, -79.20422, 0, 12.0, 1.02),
            ("M2", "rrios", "ruedalerta-240ac4000111-M2", -3.99180, -79.20610, 1, 68.5, 2.65),
            ("M3", "egonzalez", "ruedalerta-240ac4000112-M3", -3.99450, -79.20290, 0, 5.0, 1.00),
        ]
        clients = {}
        for nid, user, cid, lat, lon, caida, incl, accel in nodes_cfg:
            c = SimpleMQTTClient(cid)
            c.connect("127.0.0.1", UP_PORT)
            c.loop_start()
            c.publish(
                f"ruedalerta/v1/{user}/nodes/{nid}/up/status",
                json.dumps({"node_id": nid, "user": user, "client_id": cid, "status": "ONLINE"}),
                qos=1,
                retain=True,
            )
            c.publish(
                f"ruedalerta/v1/{user}/nodes/{nid}/up/telemetry",
                json.dumps(
                    {
                        "schemaVersion": "1.0",
                        "node_id": nid,
                        "user": user,
                        "client_id": cid,
                        "seq": 1,
                        "event_id": f"{nid}-000001",
                        "lat": lat,
                        "lon": lon,
                        "vel_kmh": 28.5 if nid != "M3" else 0.0,
                        "accel_g": accel,
                        "incl_deg": incl,
                        "contacto": 1 if nid != "M3" else 0,
                        "vibracion": 0,
                        "bat_mv": 12380,
                        "caida": caida,
                        "mov_no_auth": 0,
                        "sleep_mode": "deep" if nid == "M3" else "none",
                    }
                ),
                qos=1,
            )
            clients[nid] = c

        # Nodo no autorizado M99 para demostrar filtro del gateway
        rogue = SimpleMQTTClient("ruedalerta-intruso-M99")
        rogue.connect("127.0.0.1", UP_PORT)
        rogue.loop_start()
        rogue.publish(
            "ruedalerta/v1/desconocido/nodes/M99/up/telemetry",
            json.dumps({"node_id": "M99", "user": "desconocido", "seq": 1, "lat": 0.0, "lon": 0.0, "caida": 1}),
            qos=1,
        )
        time.sleep(1.2)
        rogue.disconnect()

        # ----------------------------------------------------------------------
        # PRUEBA B.5: Nodo que duerme (M3) conservando seq y sin falso OFFLINE
        # ----------------------------------------------------------------------
        rtc_state_file.write_text(json.dumps({"seq": 1, "ev": 1}), encoding="utf-8")
        c3 = clients["M3"]
        c3.publish(
            "ruedalerta/v1/egonzalez/nodes/M3/up/status",
            json.dumps(
                {
                    "node_id": "M3",
                    "user": "egonzalez",
                    "client_id": "ruedalerta-240ac4000112-M3",
                    "status": "SLEEPING",
                    "seq": 1,
                    "next_wake_s": 6,
                }
            ),
            qos=1,
            retain=True,
        )
        time.sleep(0.2)
        c3.disconnect()

        # Simulamos 6.5 s de deepsleep (M1/M2 siguen activos, M3 duerme)
        time.sleep(3.5)
        for nid, user, cid, lat, lon, _, _, _ in nodes_cfg[:2]:
            clients[nid].publish(
                f"ruedalerta/v1/{user}/nodes/{nid}/up/telemetry",
                json.dumps(
                    {
                        "node_id": nid,
                        "user": user,
                        "client_id": cid,
                        "seq": 2,
                        "event_id": f"{nid}-000002",
                        "lat": lat,
                        "lon": lon,
                        "caida": 0,
                        "bat_mv": 12400,
                    }
                ),
                qos=1,
            )
        time.sleep(3.2)

        # Despertar M3: recupera seq desde RTC simulado e incrementa a seq=2
        rtc_loaded = json.loads(rtc_state_file.read_text(encoding="utf-8"))
        next_seq = rtc_loaded["seq"] + 1
        rtc_state_file.write_text(json.dumps({"seq": next_seq, "ev": next_seq}), encoding="utf-8")
        c3_wake = SimpleMQTTClient("ruedalerta-240ac4000112-M3")
        c3_wake.connect("127.0.0.1", UP_PORT)
        c3_wake.loop_start()
        c3_wake.publish(
            "ruedalerta/v1/egonzalez/nodes/M3/up/status",
            json.dumps({"node_id": "M3", "user": "egonzalez", "status": "ONLINE", "reset_cause": "DEEPSLEEP_WAKE"}),
            qos=1,
            retain=True,
        )
        c3_wake.publish(
            "ruedalerta/v1/egonzalez/nodes/M3/up/telemetry",
            json.dumps(
                {
                    "node_id": "M3",
                    "user": "egonzalez",
                    "client_id": "ruedalerta-240ac4000112-M3",
                    "seq": next_seq,
                    "event_id": f"M3-{next_seq:06d}",
                    "lat": -3.99450,
                    "lon": -79.20290,
                    "caida": 0,
                    "bat_mv": 12360,
                    "sleep_mode": "deep",
                }
            ),
            qos=1,
        )
        time.sleep(0.8)
        c3_wake.disconnect()
        clients["M1"].disconnect()
        clients["M2"].disconnect()

        # ----------------------------------------------------------------------
        # PRUEBA B.4: Identidad repetida (client_id duplicado) contra Mosquitto real
        # ----------------------------------------------------------------------
        dup_log = out_dir / "05_identidad_repetida.txt"
        dup_events = []
        c_a = SimpleMQTTClient("ruedalerta-colision-g4")
        c_a.on_disconnect = lambda exc: dup_events.append(f"Cliente A (M1) desconectado por broker: {exc}")
        c_a.connect("127.0.0.1", UP_PORT)
        c_a.loop_start()
        dup_events.append("Cliente A (M1) conectado con client_id=ruedalerta-colision-g4")
        time.sleep(0.4)

        c_b = SimpleMQTTClient("ruedalerta-colision-g4")
        c_b.connect("127.0.0.1", UP_PORT)
        c_b.loop_start()
        dup_events.append("Cliente B (M2) conectado con el MISMO client_id=ruedalerta-colision-g4")
        time.sleep(0.6)
        c_b.disconnect()
        c_a.disconnect()

        # Extraer lineas relevantes del log real de Mosquitto
        mosq_lines = [
            line
            for line in up_log.read_text(encoding="utf-8", errors="ignore").splitlines()
            if "ruedalerta-colision-g4" in line
        ]
        dup_log.write_text(
            "=== Eventos de clientes ===\n"
            + "\n".join(dup_events)
            + "\n\n=== Log real de Mosquitto ===\n"
            + "\n".join(mosq_lines)
            + "\n",
            encoding="utf-8",
        )

        # ----------------------------------------------------------------------
        # PRUEBA B.6: Reinicio simultaneo (Sin Jitter vs Con Backoff + Full Jitter)
        # ----------------------------------------------------------------------
        reboot_results = {}
        for mode_name, jitter_on in [("sin_jitter", False), ("con_jitter", True)]:
            t0 = time.monotonic()
            barrier = threading.Barrier(3)
            rec = {}

            def worker(nid: str, seed_offset: int, use_jitter: bool) -> None:
                rng = random.Random(100 + seed_offset)
                barrier.wait()
                base_ms, cap_ms, attempt = 1000, 16000, 1
                exp_ms = min(cap_ms, base_ms * (2 ** attempt))
                wait_ms = rng.randint(0, exp_ms) if use_jitter else exp_ms
                time.sleep(wait_ms / 1000.0)
                c = SimpleMQTTClient(f"ruedalerta-reboot-{mode_name}-{nid}")
                c.connect("127.0.0.1", UP_PORT)
                elapsed_ms = round((time.monotonic() - t0) * 1000.0, 1)
                c.disconnect()
                rec[nid] = {"wait_ms": wait_ms, "connected_at_ms": elapsed_ms}

            threads = [
                threading.Thread(target=worker, args=("M1", 1, jitter_on)),
                threading.Thread(target=worker, args=("M2", 2, jitter_on)),
                threading.Thread(target=worker, args=("M3", 3, jitter_on)),
            ]
            for t in threads:
                t.start()
            for t in threads:
                t.join()

            vals = [v["connected_at_ms"] for v in rec.values()]
            reboot_results[mode_name] = {
                "nodos": rec,
                "dispersion_ms": round(max(vals) - min(vals), 1),
            }

        (out_dir / "06_reinicio_simultaneo.json").write_text(
            json.dumps(reboot_results, indent=2), encoding="utf-8"
        )

        # ----------------------------------------------------------------------
        # PRUEBA EXTRA: Corte de Mosquitto downstream + pendientes.jsonl + recuperacion
        # ----------------------------------------------------------------------
        stop_proc(sub_proc)
        stop_proc(down_proc)
        time.sleep(1.5)

        c1_cut = SimpleMQTTClient("ruedalerta-240ac4000110-M1")
        c1_cut.connect("127.0.0.1", UP_PORT)
        c1_cut.loop_start()
        for s in (10, 11):
            c1_cut.publish(
                "ruedalerta/v1/jcampana/nodes/M1/up/telemetry",
                json.dumps(
                    {
                        "node_id": "M1",
                        "user": "jcampana",
                        "client_id": "ruedalerta-240ac4000110-M1",
                        "seq": s,
                        "event_id": f"M1-{s:06d}",
                        "lat": -3.9935,
                        "lon": -79.2045,
                        "incl_deg": 65.0 if s == 11 else 4.0,
                        "accel_g": 2.45 if s == 11 else 1.01,
                        "caida": 1 if s == 11 else 0,
                        "bat_mv": 12300,
                    }
                ),
                qos=1,
            )
        time.sleep(1.2)
        c1_cut.disconnect()

        # Guardar copia de pendientes.jsonl antes de recuperar Mosquitto
        if pending_file.exists():
            shutil.copyfile(pending_file, out_dir / "07_pendientes_durante_corte.jsonl")

        # Reiniciar Mosquitto downstream y mosquitto_sub inmediatamente para capturar recuperacion
        down_proc = start_mosquitto(DOWN_PORT, out_dir / "08_mosquitto_downstream_rec.log", tmp_dir, wait_s=0.15)
        sub_rec_f = (out_dir / "09_mosquitto_sub_recuperacion.log").open("w", encoding="utf-8")
        sub_proc = subprocess.Popen(
            [MOSQUITTO_SUB_BIN, "-h", "127.0.0.1", "-p", str(DOWN_PORT), "-t", "ruedalerta/v1/#", "-v"],
            stdout=sub_rec_f,
            stderr=subprocess.STDOUT,
            text=True,
        )
        time.sleep(2.5)
        stop_proc(sub_proc)
        sub_rec_f.close()

    finally:
        stop_proc(gw_proc)
        gw_f.close()
        if sub_proc.poll() is None:
            stop_proc(sub_proc)
        sub_f.close()
        stop_proc(up_proc)
        stop_proc(down_proc)
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("./evidencias_host")
    run_suite(target)
    print(f"Suite ejecutada correctamente. Evidencias guardadas en: {target.resolve()}")

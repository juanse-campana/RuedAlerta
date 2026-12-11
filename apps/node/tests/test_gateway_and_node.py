"""Pruebas unitarias para el gateway RuedAlerta (S6/S7)."""

from __future__ import annotations

from pathlib import Path
import sys
import tempfile
import unittest

BROKER_DIR = Path(__file__).resolve().parents[2] / "broker"
sys.path.insert(0, str(BROKER_DIR))

from gateway import RuedAlertaGateway, regla_local  # noqa: E402


class TestRuedAlertaGateway(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        self.pending = Path(self.tmpdir.name) / "pendientes.jsonl"
        self.gw = RuedAlertaGateway(pending_path=self.pending)

    def tearDown(self) -> None:
        self.tmpdir.cleanup()

    def test_accepts_registered_nodes_and_rejects_unknown(self) -> None:
        ok = self.gw.process_telemetry(
            {
                "node_id": "M1",
                "user": "jcampana",
                "client_id": "ruedalerta-240ac4000110-M1",
                "seq": 1,
                "event_id": "M1-000001",
                "lat": -3.99313,
                "lon": -79.20422,
                "caida": 0,
            },
            now=100.0,
        )
        self.assertTrue(ok["accepted"])
        self.assertEqual(ok["out_messages"][0]["topic"], "ruedalerta/v1/gateway/out/jcampana/M1/telemetry")

        bad_node = self.gw.process_telemetry({"node_id": "M99", "user": "intruso", "seq": 1}, now=101.0)
        self.assertFalse(bad_node["accepted"])

        bad_user = self.gw.process_telemetry({"node_id": "M1", "user": "otro", "seq": 2}, now=102.0)
        self.assertFalse(bad_user["accepted"])

    def test_local_alert_rule_for_fall_and_unauthorized_movement(self) -> None:
        res_fall = self.gw.process_telemetry(
            {
                "node_id": "M2",
                "user": "rrios",
                "seq": 4,
                "event_id": "M2-000004",
                "lat": -3.991,
                "lon": -79.205,
                "incl_deg": 68.5,
                "accel_g": 2.5,
                "caida": 1,
            },
            now=200.0,
        )
        self.assertIsNotNone(res_fall["alert"])
        self.assertEqual(len(res_fall["out_messages"]), 2)
        self.assertEqual(res_fall["out_messages"][1]["topic"], "ruedalerta/v1/gateway/out/rrios/M2/alerts")

        self.assertIn("movimiento no autorizado", regla_local({"mov_no_auth": 1, "lat": -3.99, "lon": -79.2}))

    def test_sleeping_node_not_marked_offline_during_sleep_window(self) -> None:
        self.gw.process_telemetry(
            {"node_id": "M3", "user": "egonzalez", "seq": 10, "event_id": "M3-000010", "caida": 0},
            now=1000.0,
        )
        st_res = self.gw.process_status(
            {"node_id": "M3", "user": "egonzalez", "status": "SLEEPING", "next_wake_s": 20},
            now=1001.0,
        )
        self.assertEqual(st_res["status"], "SLEEPING")

        # Han pasado 25 s: un nodo normal (15s) caeria, pero M3 duerme hasta 1001+20+15=1036
        offline_25 = self.gw.check_timeouts(now=1026.0)
        self.assertNotIn("M3", offline_25)
        self.assertEqual(self.gw.state["M3"]["status"], "SLEEPING")

        # Si excede la ventana de sueno + margen (> 1036 y ttl_s=45 -> > 1046), entonces si cae
        offline_60 = self.gw.check_timeouts(now=1060.0)
        self.assertIn("M3", offline_60)

    def test_duplicate_event_id_flagged_without_duplicate_alert(self) -> None:
        msg = {
            "node_id": "M1",
            "user": "jcampana",
            "seq": 7,
            "event_id": "M1-000007",
            "lat": -3.99,
            "lon": -79.20,
            "caida": 1,
        }
        first = self.gw.process_telemetry(msg, now=10.0)
        second = self.gw.process_telemetry(msg, now=12.0)
        self.assertFalse(first["duplicate"])
        self.assertEqual(len(first["out_messages"]), 2)
        self.assertTrue(second["duplicate"])
        self.assertEqual(len(second["out_messages"]), 1)

    def test_store_and_forward_pendientes_preserves_order(self) -> None:
        for seq in (1, 2, 3):
            self.gw.save_pending({"topic": f"t/{seq}", "payload": {"seq": seq}})

        delivered = []

        def fake_pub(topic: str, body: str) -> bool:
            delivered.append(topic)
            return True

        sent = self.gw.flush_pending(fake_pub)
        self.assertEqual(sent, 3)
        self.assertEqual(delivered, ["t/1", "t/2", "t/3"])
        self.assertFalse(self.pending.exists())


if __name__ == "__main__":
    unittest.main()

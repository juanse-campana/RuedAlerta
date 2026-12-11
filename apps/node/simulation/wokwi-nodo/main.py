"""Firmware MicroPython para nodo RuedAlerta (ESP32-WROOM-32 / Wokwi).

Soporta:
- Identidad unica derivada de machine.unique_id() (+ NODE_ID para simuladores).
- Lectura de sensores reales (MPU-6050 I2C, contacto GPIO34, vibracion GPIO27,
  bateria ADC1 GPIO35) con respaldo simulado cuando faltan modulos en Wokwi.
- Decision local inmediata (sirena GPIO25 + LED GPIO33) ante caida o robo.
- Sueno ligero/profundo con persistencia de secuencia en machine.RTC().memory().
- Reconexion con retroceso exponencial y espera aleatoria (Full Jitter).
"""

import gc
import machine
import network
import ssl
import time
import ubinascii
import ujson
import urandom
from umqtt.simple import MQTTClient

# ==============================================================================
# CONFIGURACION POR INTEGRANTE / NODO (editar por maquina antes de ejecutar)
# ==============================================================================
USER_TAG = "jcampana"       # Cambiar a: "jcampana", "rrios" o "egonzalez"
NODE_ID = "M1"              # Cambiar a: "M1", "M2" o "M3"
SITE_ID = "loja-est-01"

WIFI_SSID = "Wokwi-GUEST"
WIFI_PASS = ""

# Broker accesible desde Wokwi (puede ser test.mosquitto.org o tunnel/IP del gateway)
MQTT_HOST = "test.mosquitto.org"
MQTT_PORT = 1883            # 1883 sin TLS para pruebas rapidas, 8883 con TLS
USE_TLS = False
CA_CERT_PATH = "mosquitto.org.crt"

# Para Prueba 1 (identidad repetida): poner un string fijo en dos nodos a la vez.
# En operacion normal dejar en None para usar machine.unique_id().
FORCE_CLIENT_ID = None

# Para Prueba 2 (nodo que duerme): "none", "light" o "deep"
SLEEP_MODE = "none"
SLEEP_INTERVAL_MS = 15000   # 15 s entre lecturas cuando duerme
PUBLISH_INTERVAL_MS = 5000  # 5 s en modo continuo (segun S6)

# Para Prueba 3 (reinicio simultaneo): comparar True vs False
JITTER_ENABLED = True
BACKOFF_BASE_MS = 1000
BACKOFF_CAP_MS = 16000
FORCE_INITIAL_BACKOFF_TEST = False  # True simula contencion inicial al arrancar

# ==============================================================================
# MAPEO DE PINES ESP32-WROOM-32 (ver apps/node/hardware/conexiones.md)
# ==============================================================================
PIN_I2C_SDA = 21
PIN_I2C_SCL = 22
PIN_GPS_RX = 16
PIN_GPS_TX = 17
PIN_VIBRACION = 27
PIN_CONTACTO = 34       # Input-only (desde optoacoplador / divisor 12V -> 3.3V)
PIN_BATERIA_ADC = 35    # ADC1_CH7 (seguro con Wi-Fi activo; ADC2 no sirve con Wi-Fi)
PIN_SIRENA = 25         # Salida a MOSFET canal N + diodo flyback
PIN_LED = 33            # Indicador local

MPU6050_ADDR = 0x68
PENDING_FILE = "pendientes_nodo.jsonl"
MAX_PENDING_LINES = 50

# Semilla para urandom con entropia de tiempo + unique_id
_BOOT_MS = time.ticks_ms()
_UID_BYTES = machine.unique_id()
_UID_HEX = ubinascii.hexlify(_UID_BYTES).decode()

# ==============================================================================
# ARBOL DE TEMAS MQTT (alineado con ARCHITECTURE.md + usuario en tema S7)
# ==============================================================================
TOPIC_TELEMETRY = "ruedalerta/v1/%s/nodes/%s/up/telemetry" % (USER_TAG, NODE_ID)
TOPIC_STATUS = "ruedalerta/v1/%s/nodes/%s/up/status" % (USER_TAG, NODE_ID)
TOPIC_CMD = "ruedalerta/v1/%s/nodes/%s/down/cmd" % (USER_TAG, NODE_ID)


def log(msg):
    dt = time.ticks_diff(time.ticks_ms(), _BOOT_MS)
    print("[%s@%s t=%6dms] %s" % (USER_TAG, NODE_ID, dt, msg))


def build_client_id():
    if FORCE_CLIENT_ID:
        return FORCE_CLIENT_ID
    # En hardware real unique_id() es la MAC eFuse unica del chip; en Wokwi dos
    # instancias pueden compartir MAC por defecto, asi que anexamos NODE_ID.
    return "ruedalerta-%s-%s" % (_UID_HEX, NODE_ID)


# ==============================================================================
# MEMORIA RTC PARA CONSERVAR SECUENCIA ENTRE CICLOS DE SUENO
# ==============================================================================
rtc = machine.RTC()


def load_rtc_state():
    raw = rtc.memory()
    if raw:
        try:
            data = ujson.loads(raw.decode())
            if isinstance(data, dict) and "seq" in data:
                return data
        except Exception:
            pass
    return {"seq": 0, "ev": 0}


def save_rtc_state(state):
    rtc.memory(ujson.dumps(state).encode())


# ==============================================================================
# INICIALIZACION DE HARDWARE Y SENSORES
# ==============================================================================
pin_contacto = machine.Pin(PIN_CONTACTO, machine.Pin.IN)
pin_vibracion = machine.Pin(PIN_VIBRACION, machine.Pin.IN, machine.Pin.PULL_DOWN)
pin_sirena = machine.Pin(PIN_SIRENA, machine.Pin.OUT)
pin_led = machine.Pin(PIN_LED, machine.Pin.OUT)
pin_sirena.value(0)
pin_led.value(0)

adc_bat = machine.ADC(machine.Pin(PIN_BATERIA_ADC))
adc_bat.atten(machine.ADC.ATTN_11DB)  # Rango ~0..3.3V

i2c = machine.I2C(0, scl=machine.Pin(PIN_I2C_SCL), sda=machine.Pin(PIN_I2C_SDA), freq=400000)
HAS_MPU6050 = MPU6050_ADDR in i2c.scan()
if HAS_MPU6050:
    try:
        i2c.writeto_mem(MPU6050_ADDR, 0x6B, b"\x00")  # Despertar MPU-6050
        log("MPU-6050 detectado en I2C 0x68")
    except Exception as exc:
        HAS_MPU6050 = False
        log("MPU-6050 no inicializo: %s" % exc)
else:
    log("MPU-6050 no presente en I2C; usando lecturas simuladas de respaldo")


def read_mpu6050():
    """Lee aceleracion (g) e inclinacion aproximada (grados) desde MPU-6050."""
    if not HAS_MPU6050:
        # Simulacion controlada para Wokwi sin modulo fisico
        tilt = 4.0 + (urandom.getrandbits(4) % 10)
        accel = 1.0 + ((urandom.getrandbits(4) % 5) * 0.05)
        if urandom.getrandbits(8) < 15:  # ~6% probabilidad de caida simulada
            tilt = 68.5
            accel = 2.65
        return round(accel, 2), round(tilt, 1)

    raw = i2c.readfrom_mem(MPU6050_ADDR, 0x3B, 6)

    def to_int16(h, l):
        v = (h << 8) | l
        return v - 65536 if v >= 32768 else v

    ax = to_int16(raw[0], raw[1]) / 16384.0
    ay = to_int16(raw[2], raw[3]) / 16384.0
    az = to_int16(raw[4], raw[5]) / 16384.0
    mag = (ax * ax + ay * ay + az * az) ** 0.5
    # Inclinacion aproximada respecto al eje vertical Z
    tilt = min(90.0, abs(ax) * 90.0 + abs(ay) * 45.0)
    return round(mag, 2), round(tilt, 1)


def read_sensors(seq, ev):
    """Captura trama completa de RuedAlerta y aplica decision local."""
    accel_g, incl_deg = read_mpu6050()
    contacto = pin_contacto.value()
    vibracion = pin_vibracion.value()
    raw_bat = adc_bat.read()
    # Divisor 100k/27k -> ~12.6V max mapeado a 3.3V
    bat_mv = int((raw_bat / 4095.0) * 12600)
    if bat_mv < 1000:
        bat_mv = 12350  # Valor nominal si pin ADC esta flotante en Wokwi

    # Coordenadas simuladas en Loja (-3.99, -79.21) como en S6
    lat = round(-3.99313 + ((urandom.getrandbits(10) % 200) - 100) * 0.00005, 5)
    lon = round(-79.20422 + ((urandom.getrandbits(10) % 200) - 100) * 0.00005, 5)
    vel_kmh = round(25.0 + (urandom.getrandbits(5) % 20), 1) if contacto else 0.0

    # Regla local de deteccion (sin esperar a Internet/broker)
    caida = 1 if (incl_deg >= 55.0 or accel_g >= 2.2) else 0
    mov_no_autorizado = 1 if (contacto == 0 and vibracion == 1) else 0

    if caida or mov_no_autorizado:
        pin_sirena.value(1)
        pin_led.value(1)
        log("ALERTA LOCAL: sirena ON (caida=%d, mov=%d)" % (caida, mov_no_autorizado))
    else:
        pin_sirena.value(0)
        pin_led.value(0)

    ev += 1
    event_id = "%s-%06d" % (NODE_ID, ev)
    payload = {
        "schemaVersion": "1.0",
        "node_id": NODE_ID,
        "user": USER_TAG,
        "client_id": build_client_id(),
        "site_id": SITE_ID,
        "seq": seq,
        "event_id": event_id,
        "lat": lat,
        "lon": lon,
        "vel_kmh": vel_kmh,
        "accel_g": accel_g,
        "incl_deg": incl_deg,
        "contacto": contacto,
        "vibracion": vibracion,
        "bat_mv": bat_mv,
        "caida": caida,
        "mov_no_auth": mov_no_autorizado,
        "sleep_mode": SLEEP_MODE,
        "uptime_ms": time.ticks_diff(time.ticks_ms(), _BOOT_MS),
    }
    return payload, ev


# ==============================================================================
# COLA LOCAL EN FLASH (RESPALDO ANTE CORTES)
# ==============================================================================
def enqueue_pending(payload):
    try:
        lines = []
        try:
            with open(PENDING_FILE, "r") as f:
                lines = f.readlines()
        except OSError:
            pass
        lines.append(ujson.dumps(payload) + "\n")
        if len(lines) > MAX_PENDING_LINES:
            lines = lines[-MAX_PENDING_LINES:]
        with open(PENDING_FILE, "w") as f:
            for line in lines:
                f.write(line)
        log("Guardado offline en %s (cola=%d)" % (PENDING_FILE, len(lines)))
    except Exception as exc:
        log("Error guardando pendiente: %s" % exc)


def flush_pending(client):
    try:
        with open(PENDING_FILE, "r") as f:
            lines = f.readlines()
    except OSError:
        return

    if not lines:
        return

    remaining = []
    for i, line in enumerate(lines):
        try:
            client.publish(TOPIC_TELEMETRY, line.strip().encode(), qos=1)
        except Exception:
            remaining = lines[i:]
            break

    if remaining:
        with open(PENDING_FILE, "w") as f:
            for line in remaining:
                f.write(line)
    else:
        try:
            import os
            os.remove(PENDING_FILE)
        except Exception:
            with open(PENDING_FILE, "w") as f:
                f.write("")
        log("Cola offline vaciada (%d eventos reenviados)" % len(lines))


# ==============================================================================
# CONEXION WI-FI Y MQTT CON RETROCESO EXPONENCIAL + JITTER
# ==============================================================================
def compute_backoff_ms(attempt):
    exp = min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * (2 ** min(attempt, 6)))
    if not JITTER_ENABLED:
        return exp
    # Full Jitter (AWS Architecture Blog): random en [0, exp]
    tag_mix = sum(ord(c) for c in (NODE_ID + USER_TAG))
    us_mix = time.ticks_us() & 0xFFFF
    rand_val = urandom.getrandbits(16) ^ us_mix ^ (tag_mix * 131) ^ _UID_BYTES[-1]
    return rand_val % (exp + 1)


def connect_wifi():
    sta = network.WLAN(network.STA_IF)
    sta.active(True)
    if not sta.isconnected():
        log("Conectando Wi-Fi (%s)..." % WIFI_SSID)
        sta.connect(WIFI_SSID, WIFI_PASS)
        waited = 0
        while not sta.isconnected() and waited < 15000:
            time.sleep_ms(100)
            waited += 100
    if sta.isconnected():
        log("Wi-Fi listo IP=%s" % sta.ifconfig()[0])
        return True
    log("Wi-Fi fallo timeout")
    return False


def connect_mqtt():
    client_id = build_client_id()
    ssl_params = {}
    if USE_TLS:
        try:
            import ntptime
            ntptime.settime()
        except Exception:
            pass
        with open(CA_CERT_PATH, "rb") as f:
            ca = f.read()
        ssl_params = {
            "cert_reqs": ssl.CERT_REQUIRED,
            "cadata": ca,
            "server_hostname": MQTT_HOST,
        }

    client = MQTTClient(
        client_id=client_id,
        server=MQTT_HOST,
        port=MQTT_PORT,
        keepalive=30,
        ssl=USE_TLS,
        ssl_params=ssl_params,
    )
    lwt = ujson.dumps({
        "node_id": NODE_ID,
        "user": USER_TAG,
        "client_id": client_id,
        "status": "OFFLINE_LWT",
    })
    client.set_last_will(TOPIC_STATUS, lwt.encode(), retain=True, qos=1)
    client.connect()

    online_msg = ujson.dumps({
        "node_id": NODE_ID,
        "user": USER_TAG,
        "client_id": client_id,
        "status": "ONLINE",
        "reset_cause": machine.reset_cause(),
        "sleep_mode": SLEEP_MODE,
        "jitter": JITTER_ENABLED,
    })
    client.publish(TOPIC_STATUS, online_msg.encode(), retain=True, qos=1)
    log("MQTT conectado client_id=%s" % client_id)
    return client


def connect_with_backoff():
    attempt = 0
    if FORCE_INITIAL_BACKOFF_TEST:
        w = compute_backoff_ms(1)
        log("Prueba reinicio (jitter=%s): espera inicial %d ms" % (JITTER_ENABLED, w))
        time.sleep_ms(w)

    while True:
        gc.collect()
        if connect_wifi():
            try:
                return connect_mqtt()
            except Exception as exc:
                log("Error MQTT connect: %s" % exc)
        wait_ms = compute_backoff_ms(attempt)
        log("Reintento #%d en %d ms (jitter=%s)" % (attempt + 1, wait_ms, JITTER_ENABLED))
        time.sleep_ms(wait_ms)
        attempt += 1


# ==============================================================================
# BUCLE PRINCIPAL
# ==============================================================================
def main():
    cause = machine.reset_cause()
    cause_name = "DEEPSLEEP_WAKE" if cause == machine.DEEPSLEEP_RESET else "POWER_OR_SOFT_RESET"
    log("Arranque (%s) unique_id=%s client_id=%s" % (cause_name, _UID_HEX, build_client_id()))

    state = load_rtc_state()
    seq = state["seq"]
    ev = state["ev"]
    client = connect_with_backoff()

    while True:
        seq += 1
        payload, ev = read_sensors(seq, ev)
        save_rtc_state({"seq": seq, "ev": ev})

        body = ujson.dumps(payload)
        try:
            flush_pending(client)
            client.publish(TOPIC_TELEMETRY, body.encode(), qos=1)
            log("Publicado seq=%d caida=%d bat=%dmV" % (seq, payload["caida"], payload["bat_mv"]))
        except Exception as exc:
            log("Fallo publicacion (%s); encolando seq=%d" % (exc, seq))
            enqueue_pending(payload)
            try:
                client.disconnect()
            except Exception:
                pass
            client = connect_with_backoff()
            continue

        if SLEEP_MODE == "deep":
            sleep_msg = ujson.dumps({
                "node_id": NODE_ID,
                "user": USER_TAG,
                "client_id": build_client_id(),
                "status": "SLEEPING",
                "seq": seq,
                "next_wake_s": SLEEP_INTERVAL_MS // 1000,
            })
            try:
                client.publish(TOPIC_STATUS, sleep_msg.encode(), retain=True, qos=1)
                time.sleep_ms(200)
                client.disconnect()
            except Exception:
                pass
            log("Entrando en deepsleep %d ms (seq=%d guardado en RTC)..." % (SLEEP_INTERVAL_MS, seq))
            machine.deepsleep(SLEEP_INTERVAL_MS)

        elif SLEEP_MODE == "light":
            sleep_msg = ujson.dumps({
                "node_id": NODE_ID,
                "user": USER_TAG,
                "client_id": build_client_id(),
                "status": "SLEEPING",
                "seq": seq,
                "next_wake_s": SLEEP_INTERVAL_MS // 1000,
            })
            try:
                client.publish(TOPIC_STATUS, sleep_msg.encode(), retain=True, qos=1)
            except Exception:
                pass
            log("Entrando en lightsleep %d ms (seq=%d)..." % (SLEEP_INTERVAL_MS, seq))
            machine.lightsleep(SLEEP_INTERVAL_MS)
            client = connect_with_backoff()

        else:
            time.sleep_ms(PUBLISH_INTERVAL_MS)


if __name__ == "__main__":
    main()

import gc, machine, network, time, ssl, esp, ubinascii, ntptime
from umqtt.simple import MQTTClient

def libre(etiqueta):
    gc.collect()
    print("%-22s %7d bytes libres" % (etiqueta, gc.mem_free()))

print("frecuencia CPU :", machine.freq() // 1_000_000, "MHz")
print("tamaño flash   :", esp.flash_size() // 1024, "KB")
print("id único       :", ubinascii.hexlify(machine.unique_id()).decode())
libre("al arrancar")

t0 = time.ticks_ms()
sta = network.WLAN(network.STA_IF); sta.active(True)
sta.connect("Wokwi-GUEST", "")
while not sta.isconnected():
    time.sleep_ms(50)
print("Wi-Fi listo en", time.ticks_diff(time.ticks_ms(), t0), "ms")
libre("con Wi-Fi")

try:
    ntptime.settime()
except Exception:
    machine.RTC().datetime((2026, 12, 9, 2, 3, 40, 0, 0))

with open("mosquitto.txt", "rb") as f:
    ca = f.read()
t1 = time.ticks_ms()
c = MQTTClient("medir-" + ubinascii.hexlify(machine.unique_id()).decode(),
               "test.mosquitto.org", port=8883, ssl=True,
               ssl_params={"cert_reqs": ssl.CERT_REQUIRED, "cadata": ca,
                           "server_hostname": "test.mosquitto.org"})
c.connect()
print("MQTTS listo en", time.ticks_diff(time.ticks_ms(), t1), "ms")
libre("con MQTTS")

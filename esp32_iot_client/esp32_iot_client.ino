// esp32_iot_client.ino
#include <WiFi.h>
#include <HTTPClient.h>
#include <DHT.h>
#include <ArduinoJson.h>

// Configuración WiFi (PON TUS DATOS AQUÍ)
const char* ssid = "Cuarto1";
const char* password = "Hola1234";

// Configuración servidor (PON LA IPv4 DE TU SURFACE AQUÍ)
const char* serverURL = "http://192.168.101.56:3000/api/data";

// Sensores
#define DHT_PIN 4
#define DHT_TYPE DHT22
#define LDR_PIN 32
DHT dht(DHT_PIN, DHT_TYPE);

// Variables
unsigned long lastSend = 0;
const unsigned long INTERVAL = 5000; // 5 segundos

void setup() {
  Serial.begin(115200);
  // Inicializar sensores
  dht.begin();
  pinMode(LDR_PIN, INPUT);
  pinMode(2, OUTPUT); // LED integrado
  // Conectar WiFi
  connectToWiFi();
  Serial.println("🚀 Sistema IoT ESP32 Iniciado");
  Serial.println("📡 Conectando a WiFi...");
}

void connectToWiFi() {
  WiFi.begin(ssid, password);
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(1000);
    Serial.print(".");
    attempts++;
    digitalWrite(2, !digitalRead(2)); // LED parpadeante durante conexión
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n✅ WiFi Conectado!");
    Serial.print("📡 IP: ");
    Serial.println(WiFi.localIP());
    digitalWrite(2, HIGH); // LED encendido = conectado
  } else {
    Serial.println("\n❌ Error conectando a WiFi");
    digitalWrite(2, LOW);
  }
}

void loop() {
  // Verificar conexión WiFi
  if (WiFi.status() != WL_CONNECTED) {
    connectToWiFi();
    return;
  }
  // Enviar datos cada intervalo
  if (millis() - lastSend >= INTERVAL) {
    readAndSendData();
    lastSend = millis();
  }
  delay(1000);
}

void readAndSendData() {
  // Leer sensores
  float temperature = dht.readTemperature();
  float humidity = dht.readHumidity();
  int lightRaw = analogRead(LDR_PIN);
  int lightPercent = map(lightRaw, 0, 4095, 0, 100);

  // Verificar lecturas válidas
  if (isnan(temperature) || isnan(humidity)) {
    Serial.println("❌ Error leyendo sensor DHT");
    return;
  }

  // Crear JSON con datos
  JsonDocument doc;
  doc["deviceId"] = "ESP32_001";
  doc["temperature"] = temperature;
  doc["humidity"] = humidity;
  doc["light"] = lightPercent;
  doc["timestamp"] = millis();

  // Convertir JSON a string
  String jsonString;
  serializeJson(doc, jsonString);

  // Enviar datos al servidor
  if (sendDataToServer(jsonString)) {
    Serial.println("✅ Datos enviados correctamente");
    Serial.print("🌡️ Temp: "); Serial.print(temperature); Serial.println("°C");
    Serial.print("💧 Hum: "); Serial.print(humidity); Serial.println("%");
    Serial.print("💡 Luz: "); Serial.print(lightPercent); Serial.println("%");
    Serial.println("---");
  } else {
    Serial.println("❌ Error enviando datos");
  }
}

bool sendDataToServer(String jsonData) {
  HTTPClient http;
  http.begin(serverURL);
  http.addHeader("Content-Type", "application/json");
  int httpCode = http.POST(jsonData);
  String response = http.getString();
  http.end();

  if (httpCode == 200) {
    Serial.println("📨 Servidor respondió: " + response);
    return true;
  } else {
    Serial.print("❌ Error HTTP: ");
    Serial.println(httpCode);
    return false;
  }
}
// server.js - Servidor IoT Backend
const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Almacenamiento en memoria
let sensorData = {
    temperature: 0,
    humidity: 0,
    light: 0,
    lastUpdate: null,
    history: []
};

// API: Recibir datos del ESP32
app.post('/api/data', (req, res) => {
    const data = req.body;
    console.log('📨 Datos recibidos:', {
        device: data.deviceId,
        temperature: data.temperature,
        humidity: data.humidity,
        light: data.light
    });

    // Actualizar datos actuales
    sensorData.temperature = data.temperature;
    sensorData.humidity = data.humidity;
    sensorData.light = data.light;
    sensorData.lastUpdate = new Date();

    // Guardar en historial (mantener últimos 50 registros)
    sensorData.history.push({
        timestamp: new Date(),
        temperature: data.temperature,
        humidity: data.humidity,
        light: data.light
    });

    if (sensorData.history.length > 50) {
        sensorData.history.shift();
    }

    res.json({
        status: 'success',
        message: 'Datos recibidos correctamente',
        timestamp: new Date().toISOString()
    });
});

// API: Obtener datos actuales
app.get('/api/current', (req, res) => {
    res.json({
        temperature: sensorData.temperature,
        humidity: sensorData.humidity,
        light: sensorData.light,
        lastUpdate: sensorData.lastUpdate,
        deviceOnline: isDeviceOnline()
    });
});

// API: Obtener historial
app.get('/api/history', (req, res) => {
    res.json(sensorData.history);
});

// Servir página principal
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Verificar si el dispositivo está en línea
function isDeviceOnline() {
    if (!sensorData.lastUpdate) return false;
    const minutesSinceUpdate = (new Date() - sensorData.lastUpdate) / (1000 * 60);
    return minutesSinceUpdate < 5;
}

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`🚀 Servidor IoT ejecutándose en http://localhost:${PORT}`);
    console.log('📊 Dashboard disponible en: http://localhost:3000');
    console.log('📡 Endpoint para ESP32: http://localhost:3000/api/data');
});
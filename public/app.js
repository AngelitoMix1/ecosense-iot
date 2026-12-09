let refreshInterval = null;
let currentMetricView = 'all';
let cachedReadings = [];

// Control de refresco automático
function startAutoRefresh() {
    if (refreshInterval) clearInterval(refreshInterval);
    fetchData();
    refreshInterval = setInterval(fetchData, 5000);

    const btnOn = document.getElementById('btnAutoOn');
    const btnOff = document.getElementById('btnAutoOff');
    if (btnOn) btnOn.classList.add('pill-active');
    if (btnOff) btnOff.classList.remove('pill-active');
}

function stopAutoRefresh() {
    if (refreshInterval) {
        clearInterval(refreshInterval);
        refreshInterval = null;
    }
    const btnOn = document.getElementById('btnAutoOn');
    const btnOff = document.getElementById('btnAutoOff');
    if (btnOff) btnOff.classList.add('pill-active');
    if (btnOn) btnOn.classList.remove('pill-active');
}

// Cambio de vista al dar clic en los botones laterales (⊞, 🌡️, 💧, ☀️)
function selectMetricView(metric) {
    currentMetricView = metric;

    document.querySelectorAll('.rail-icon').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.metric === metric);
    });

    const chartTitle = document.getElementById('chartTitle');
    const chartSub = document.getElementById('chartSubtitle');
    const titles = {
        all: ['Tendencia Histórica', 'Últimas 12 muestras recibidas del ESP32'],
        temperature: ['Historial de Temperatura (°C)', 'Variación térmica en las últimas 12 lecturas'],
        humidity: ['Historial de Humedad Relativa (%)', 'Porcentaje de humedad en las últimas 12 lecturas'],
        light: ['Historial de Luminosidad (%)', 'Nivel de luz ambiental (LDR) en las últimas 12 lecturas']
    };
    if (chartTitle && chartSub) {
        chartTitle.textContent = titles[metric][0];
        chartSub.textContent = titles[metric][1];
    }

    const pin1 = document.querySelector('.pin-1');
    const pin2 = document.querySelector('.pin-2');
    if (pin1 && pin2) {
        pin1.style.opacity = (metric === 'light') ? '0.4' : '1';
        pin2.style.opacity = (metric === 'temperature' || metric === 'humidity') ? '0.4' : '1';
    }

    const kpiTemp = document.getElementById('kpiTemp');
    const kpiHum = document.getElementById('kpiHum');
    const kpiLight = document.getElementById('kpiLight');
    [kpiTemp, kpiHum, kpiLight].forEach(el => {
        if (el) el.style.outline = 'none';
    });
    if (metric === 'temperature' && kpiTemp) kpiTemp.style.outline = '1px solid #a3e635';
    if (metric === 'humidity' && kpiHum) kpiHum.style.outline = '1px solid #34d399';
    if (metric === 'light' && kpiLight) kpiLight.style.outline = '1px solid #facc15';

    renderFilteredBarChart(cachedReadings);
}

// Renderizado de barras según la métrica activa (usando item.timestamp de server.js)
function renderFilteredBarChart(readings) {
    const barChart = document.getElementById('barChart');
    if (!barChart) return;

    if (!readings || readings.length === 0) {
        barChart.innerHTML = '<div class="empty-msg">Sin muestras para graficar</div>';
        return;
    }

    const recent = readings.slice(-12);
    barChart.innerHTML = '';

    const config = {
        all: { key: 'temperature', max: 50, unit: '°', color: 'linear-gradient(180deg, #a3e635, #10b981)' },
        temperature: { key: 'temperature', max: 50, unit: '°C', color: 'linear-gradient(180deg, #fb7185, #e11d48)' },
        humidity: { key: 'humidity', max: 100, unit: '%', color: 'linear-gradient(180deg, #38bdf8, #0284c7)' },
        light: { key: 'light', max: 100, unit: '%', color: 'linear-gradient(180deg, #fde047, #f59e0b)' }
    };

    const activeCfg = config[currentMetricView] || config.all;

    recent.forEach((item) => {
        const val = Number(item[activeCfg.key]) || 0;
        const pct = Math.min(100, Math.max(10, (val / activeCfg.max) * 100));

        const timeLabel = item.timestamp
            ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
            : '--:--';

        const col = document.createElement('div');
        col.style.cssText = 'flex:1; display:flex; flex-direction:column; align-items:center; justify-content:flex-end; height:100%; gap:5px; min-width:0;';

        const label = document.createElement('span');
        label.textContent = `${Math.round(val)}${activeCfg.unit}`;
        label.style.cssText = 'font-size:10px; color:#f1f5f9; font-weight:600; white-space:nowrap;';

        const bar = document.createElement('div');
        bar.style.cssText = `width:100%; max-width:24px; height:${pct}%; background:${activeCfg.color}; border-radius:6px 6px 2px 2px; transition:height 0.35s ease; box-shadow: 0 4px 12px rgba(0,0,0,0.25);`;
        bar.title = `${timeLabel} • Temp: ${item.temperature}°C | Hum: ${item.humidity}% | Luz: ${item.light}%`;

        const timeEl = document.createElement('span');
        timeEl.textContent = timeLabel;
        timeEl.style.cssText = 'font-size:9px; color:#94a3b8; white-space:nowrap;';

        col.appendChild(label);
        col.appendChild(bar);
        col.appendChild(timeEl);
        barChart.appendChild(col);
    });
}

// Consulta directa a /api/current y /api/history de server.js
async function fetchData() {
    try {
        const [resCurrent, resHistory] = await Promise.all([
            fetch('/api/current'),
            fetch('/api/history')
        ]);

        const current = await resCurrent.json();
        const readings = await resHistory.json();
        cachedReadings = Array.isArray(readings) ? readings : [];

        const statusEl = document.getElementById('status');
        const alertPin = document.getElementById('alertPin');
        const alertPinText = document.getElementById('alertPinText');

        if (!current.lastUpdate && cachedReadings.length === 0) {
            if (statusEl) {
                statusEl.innerHTML = '<span class="status-dot offline"></span><span>Dispositivo Offline</span>';
            }
            return;
        }

        const temp = Number(current.temperature).toFixed(1);
        const hum = Number(current.humidity).toFixed(1);
        const light = Math.round(Number(current.light));

        // Estado Online/Offline según isDeviceOnline() del backend
        if (statusEl) {
            statusEl.innerHTML = current.deviceOnline
                ? '<span class="status-dot online"></span><span>Dispositivo Online</span>'
                : '<span class="status-dot offline"></span><span>Dispositivo Offline</span>';
        }

        if (alertPin && alertPinText) {
            alertPin.style.borderColor = current.deviceOnline ? 'rgba(163, 230, 53, 0.4)' : 'rgba(248, 113, 113, 0.4)';
            alertPinText.textContent = current.deviceOnline
                ? `Telemetría activa • ${temp}°C / ${hum}% HR`
                : 'Sin paquetes recientes (>5 min)';
        }

        // KPIs derechos
        document.getElementById('temperature').textContent = temp;
        document.getElementById('humidity').textContent = hum;
        document.getElementById('light').textContent = `${light}%`;

        const timeStr = current.lastUpdate
            ? new Date(current.lastUpdate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
            : '--:--:--';
        document.getElementById('lastUpdate').textContent = timeStr;

        // Etiquetas dinámicas de condición
        const tempTag = document.getElementById('tempTag');
        if (tempTag) {
            tempTag.textContent = temp > 30 ? 'Alta' : (temp < 16 ? 'Fría' : 'Normal');
        }
        const humTag = document.getElementById('humTag');
        if (humTag) {
            humTag.textContent = hum > 70 ? 'Húmedo' : (hum < 30 ? 'Seco' : 'Óptima');
        }

        // Donut Balance Ambiental
        document.getElementById('centerTemp').textContent = `${Math.round(temp)}°`;
        document.getElementById('legTemp').textContent = `${temp} °C`;
        document.getElementById('legHum').textContent = `${hum} %`;
        document.getElementById('legLight').textContent = `${light} %`;

        const ringTemp = document.getElementById('ringTemp');
        if (ringTemp) {
            const circTemp = 2 * Math.PI * 46;
            const pctTemp = Math.min(1, Math.max(0, temp / 50));
            ringTemp.style.strokeDasharray = `${circTemp}`;
            ringTemp.style.strokeDashoffset = `${circTemp * (1 - pctTemp)}`;
        }

        const ringHum = document.getElementById('ringHum');
        if (ringHum) {
            const circHum = 2 * Math.PI * 35;
            const pctHum = Math.min(1, Math.max(0, hum / 100));
            ringHum.style.strokeDasharray = `${circHum}`;
            ringHum.style.strokeDashoffset = `${circHum * (1 - pctHum)}`;
        }

        // Gauge de Luz
        const lightGauge = document.getElementById('lightGauge');
        if (lightGauge) {
            const arcLen = 141.37;
            const pctLight = Math.min(1, Math.max(0, light / 100));
            lightGauge.style.strokeDasharray = `${arcLen}`;
            lightGauge.style.strokeDashoffset = `${arcLen * (1 - pctLight)}`;
        }

        // Contador de muestras y gráfica de barras filtrada
        document.getElementById('sampleCount').textContent = `${cachedReadings.length} muestras`;
        renderFilteredBarChart(cachedReadings);

        // Lista de registros recientes (hora verde lima a la izquierda + emojis a la derecha)
        const historyList = document.getElementById('historyList');
        if (historyList) {
            const lastItems = [...cachedReadings].reverse();
            historyList.innerHTML = lastItems.map(item => {
                const t = item.timestamp
                    ? new Date(item.timestamp).toLocaleTimeString('es-MX', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: true
                    })
                    : '--:--:--';
                return `
                    <div class="history-item" style="display:flex; justify-content:space-between; align-items:center;">
                        <span class="hist-time" style="color:#a3e635; font-weight:600;">${t}</span>
                        <span style="display:flex; gap:12px; color:#f1f5f9;">
                            <span>🌡️ ${Number(item.temperature).toFixed(1)}°C</span>
                            <span>💧 ${Number(item.humidity).toFixed(1)}%</span>
                            <span>☀️ ${Math.round(Number(item.light))}%</span>
                        </span>
                    </div>
                `;
            }).join('');
        }
    } catch (error) {
        console.error('Error al obtener telemetría:', error);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    startAutoRefresh();
});
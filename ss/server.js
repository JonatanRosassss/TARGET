// server.js
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const dns = require('dns');
const ejecutarExtraccion = require('./robot');

const app = express();
const PUERTO = 3000;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.post('/api/escanear', async (req, res) => {
    const urlRecibida = req.body.url;
    console.log(`[ALERTA]: Iniciando escaneo de vector: ${urlRecibida}`);

    try {
        const urlObj = new URL(urlRecibida);
        const dominio = urlObj.hostname;

        const address = await new Promise((resolve, reject) => {
            dns.lookup(dominio, (err, address) => {
                if (err) reject(new Error(`Fallo de resolución DNS para ${dominio}`));
                else resolve(address);
            });
        });

        console.log(`[DNS]: Dominio resuelto -> IP: ${address}`);

        // 2. Geolocalización vía ip-api (Usando fetch nativo de Node)
        const geoResponse = await fetch(`http://ip-api.com/json/${address}`);
        const geoData = await geoResponse.json();

        if (geoData.status === 'fail') {
            console.log(`[GEO-WARN]: Bloqueo o fallo de localización para IP ${address}`);
        }

        console.log('[ROBOT]: Desplegando sonda de extracción...');
        const datosDelRobot = await ejecutarExtraccion(urlRecibida);
        console.log('[ROBOT]: Telemetría recuperada con éxito');

        const lineaLog = `[${new Date().toISOString()}] OBJETIVO: ${urlRecibida} | IP: ${address} | LAT: ${datosDelRobot.metricas.tiempoRespuestaMs}ms | PESO: ${datosDelRobot.metricas.pesoDocumentoKb}KB\n`;
        //fs.appendFileSync('historial.log', lineaLog, 'utf8');

        res.json({
            status: 'SUCCESS',
            dominio: dominio,
            ip: address,
            pais: geoData.country || 'Desconocido',
            ciudad: geoData.city || 'Desconocida',
            coordenadas: {
                latitud: geoData.lat || null,
                longitud: geoData.lon || null
            },
            proveedor_internet: geoData.isp || 'Desconocido',
            tecnologia: datosDelRobot.tecnologia,
            enlaces: datosDelRobot.enlaces,
            metricas: {
                h1: datosDelRobot.metricas.h1,
                secciones: datosDelRobot.metricas.secciones,
                imagenes: datosDelRobot.metricas.imagenes,
                parrafos: datosDelRobot.metricas.parrafos,
                divisiones: datosDelRobot.metricas.divisiones,
                tiempoRespuestaMs: datosDelRobot.metricas.tiempoRespuestaMs,
                pesoDocumentoKb: datosDelRobot.metricas.pesoDocumentoKb
            }
        });

    } catch (error) {
        console.error(`[ERROR CRÍTICO]: ${error.message}`);
        res.status(500).json({ status: 'ERROR', error: error.message });
    }
});

app.listen(PUERTO, () => {
    console.log(`[BÚNKER CENTRAL]: Escuchando comunicaciones en puerto ${PUERTO}`);
});

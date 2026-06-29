// robot.js
const cheerio = require('cheerio');
const puppeteer = require('puppeteer');

async function ejecutarExtraccion(urlObjetivo) {
    let navegador;
    try {
        navegador = await puppeteer.launch({ headless: 'new' });
        const pagina = await navegador.newPage();

        const tiempoInicio = Date.now();
        const respuestaRed = await pagina.goto(urlObjetivo, { waitUntil: 'networkidle2', timeout: 35000 });
        const codigoHtml = await pagina.content();

        const tiempoRespuestaMs = Date.now() - tiempoInicio;
        const pesoDocumentoKb = (Buffer.byteLength(codigoHtml, 'utf8') / 1024).toFixed(2);

        const headers = respuestaRed.headers();

        const $ = cheerio.load(codigoHtml);

        const h1 = $('h1').first().text().trim() || 'Sin Título H1';
        const imagenes = $('img').length;
        const parrafos = $('p').length;
        const divisiones = $('div').length;
        const secciones = $('section').length;

        const enlacesSet = new Set();
        $('a').each((_, el) => {
            const href = $(el).attr('href');
            if (href && href.startsWith('http')) {
                enlacesSet.add(href);
            }
        });
        const enlaces = Array.from(enlacesSet);

        const detecciones = [];

        if (headers['server']) {
            detecciones.push({ tecnologia: headers['server'], tipo: 'servidor', evidencia: `Header Server: ${headers['server']}` });
        }
        if (headers['x-powered-by']) {
            detecciones.push({ tecnologia: headers['x-powered-by'], tipo: 'lenguaje_backend', evidencia: `Header X-Powered-By: ${headers['x-powered-by']}` });
        }
        if (headers['cf-ray'] || headers['x-sucuri-id']) {
            detecciones.push({ tecnologia: 'Cloudflare / Sucuri', tipo: 'cdn', evidencia: 'Header WAF/CDN detectado' });
        }

        const generator = $('meta[name="generator"]').attr('content');
        if (generator) {
            detecciones.push({ tecnologia: generator, tipo: 'cms', evidencia: `Meta Generator: ${generator}` });
        }
        if ($('[data-reactroot], #root').length > 0) {
            detecciones.push({ tecnologia: 'React', tipo: 'libreria_frontend', evidencia: 'Nodo #root o data-reactroot' });
        }
        if ($('[data-v-app], #app').length > 0) {
            detecciones.push({ tecnologia: 'Vue', tipo: 'framework_frontend', evidencia: 'Nodo #app o data-v-app' });
        }
        if ($('[ng-version], ng-app').length > 0) {
            detecciones.push({ tecnologia: 'Angular', tipo: 'framework_frontend', evidencia: 'Atributo ng-version' });
        }

        await navegador.close();

        return {
            metricas: {
                tiempoRespuestaMs,
                pesoDocumentoKb,
                h1,
                imagenes,
                parrafos,
                divisiones,
                secciones
            },
            tecnologia: {
                detecciones: detecciones
            },
            enlaces: enlaces
        };

    } catch (error) {
        if (navegador) await navegador.close();
        throw new Error(`Fallo en el scraping de ${urlObjetivo}: ${error.message}`);
    }
}

module.exports = ejecutarExtraccion;

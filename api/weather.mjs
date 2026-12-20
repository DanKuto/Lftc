import { forecastId, nearestStation, parseForecast, parseTown } from '../cwa.mjs';

const CWA = 'https://opendata.cwa.gov.tw/api/v1/rest/datastore/';

async function get(url, options) {
    const res = await fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`${new URL(url).pathname} 回應 ${res.status}`);
    return res;
}

export default async function handler(req, res) {
    const lat = Number(Number(req.query.lat).toFixed(2)), lon = Number(Number(req.query.lon).toFixed(2));
    if (!(lat > 21 && lat < 27 && lon > 118 && lon < 123)) return res.status(400).json({ error: '只支援臺灣的位置' });

    const key = process.env.CWA_API_KEY?.trim();
    if (!key) return res.status(500).json({ error: '伺服器沒有設定 CWA_API_KEY' });

    const cwa = async (id, params = {}) => (await get(`${CWA}${id}?${new URLSearchParams(params)}`, { headers: { Authorization: key } })).json();
    try {
        const place = parseTown(await (await get(`https://api.nlsc.gov.tw/other/TownVillagePointQuery/${lon}/${lat}/4326`)).text());
        if (!place) return res.status(404).json({ error: '這個位置查不到鄉鎮' });
        const [observation, forecast] = await Promise.all([
            cwa('O-A0003-001'),
            cwa(forecastId(place.county), { LocationName: place.town, ElementName: '溫度,3小時降雨機率' })
        ]);
        res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600');
        res.status(200).json({ ...nearestStation(observation, { lat, lon }), ...parseForecast(forecast, Date.now()), town: place.county + place.town });
    } catch (error) {
        console.error('天氣查詢失敗', error.message, error.cause?.code || '');
        res.status(502).json({ error: '氣象署或國土測繪中心暫時查不到資料' });
    }
}

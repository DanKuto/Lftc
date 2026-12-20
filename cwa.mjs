// 中央氣象署開放資料的解析；由 api/weather.mjs 在伺服器端使用，授權碼不會進到網頁
const COUNTIES = ['宜蘭縣', '桃園市', '新竹縣', '苗栗縣', '彰化縣', '南投縣', '雲林縣', '嘉義縣', '屏東縣', '臺東縣', '花蓮縣', '澎湖縣', '基隆市', '新竹市', '嘉義市', '臺北市', '高雄市', '新北市', '臺中市', '臺南市', '連江縣', '金門縣'];
const HOUR = 3600000;

// 鄉鎮預報「未來 3 天」的資料編號：F-D0047-001、005、009…，依縣市順序
export const forecastId = county => {
    const i = COUNTIES.indexOf(county);
    if (i < 0) throw new Error(`不認得的縣市：${county}`);
    return `F-D0047-${String(i * 4 + 1).padStart(3, '0')}`;
};

export function parseTown(xml) {
    const pick = tag => xml.match(new RegExp(`<${tag}>([^<]+)</${tag}>`))?.[1].trim();
    const county = pick('ctyName'), town = pick('townName');
    return county && town ? { county, town } : null;
}

export function kindOf(text) {
    if (text.includes('雷')) return 'storm';
    if (text.includes('雪')) return 'snow';
    if (/大雨|豪雨/.test(text)) return 'heavy';
    if (/毛毛雨|小雨|細雨/.test(text)) return 'drizzle';
    if (text.includes('雨')) return 'rain';
    if (text.includes('霧')) return 'fog';
    if (text.startsWith('陰')) return 'overcast';
    if (text.includes('多雲')) return 'partly';
    return 'clear';
}

const valid = value => value !== undefined && value !== '' && Number(value) > -90;

// 挑最近、而且有天氣現象和氣溫的測站；海拔高的測站要扣分，平地才不會用到山上的溫度
export function nearestStation(data, { lat, lon }) {
    const stations = data.records.Station.filter(s => s.WeatherElement.Weather && s.WeatherElement.Weather !== '-99' && valid(s.WeatherElement.AirTemperature)).map(s => {
        const at = s.GeoInfo.Coordinates.find(c => c.CoordinateName === 'WGS84');
        const distance = Math.hypot((at.StationLatitude - lat) * 111, (at.StationLongitude - lon) * 111 * Math.cos(lat * Math.PI / 180));
        return { s, score: distance + Number(s.GeoInfo.StationAltitude) / 50 };
    }).sort((a, b) => a.score - b.score);
    if (!stations.length) throw new Error('沒有可用的測站觀測');
    const { StationName, ObsTime, WeatherElement: w } = stations[0].s;
    return { station: StationName, observedAt: ObsTime.DateTime, label: w.Weather, kind: kindOf(w.Weather), temp: Math.round(w.AirTemperature), wind: valid(w.WindSpeed) ? Math.round(w.WindSpeed * 3.6) : 8 };
}

export function parseForecast(data, now) {
    const { WeatherElement: elements } = data.records.Locations[0].Location[0];
    const times = name => elements.find(e => e.ElementName === name).Time;
    const temps = times('溫度').filter(t => { const at = Date.parse(t.DataTime); return at > now - HOUR && at <= now + 24 * HOUR; }).map(t => Number(t.ElementValue[0].Temperature));
    const rain = times('3小時降雨機率').map(t => ({ end: Date.parse(t.EndTime), chance: t.ElementValue[0].ProbabilityOfPrecipitation })).filter(t => t.end > now && valid(t.chance));
    if (!temps.length || !rain.length) throw new Error('預報資料沒有涵蓋現在');
    // 這一段剩不到一小時，就連下一段一起看
    const use = rain.slice(0, rain[0].end - now < HOUR ? 2 : 1), end = new Date(use.at(-1).end + 8 * HOUR).getUTCHours();
    return { min: Math.min(...temps), max: Math.max(...temps), rainChance: Math.max(...use.map(t => Number(t.chance))), rainUntil: end || 24 };
}

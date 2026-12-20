import assert from 'node:assert/strict';
import { forecastId, kindOf, nearestStation, parseForecast, parseTown } from './cwa.mjs';

assert.equal(forecastId('宜蘭縣'), 'F-D0047-001');
assert.equal(forecastId('臺中市'), 'F-D0047-073');
assert.equal(forecastId('金門縣'), 'F-D0047-085');
assert.throws(() => forecastId('火星縣'));
assert.deepEqual(parseTown('<a><ctyName>臺中市</ctyName><townName>西區</townName></a>'), { county: '臺中市', town: '西區' });
assert.equal(parseTown('<a></a>'), null);

for (const [text, kind] of [['晴', 'clear'], ['多雲', 'partly'], ['陰', 'overcast'], ['陰有雨', 'rain'], ['陰有小雨', 'drizzle'], ['有雷雨', 'storm'], ['有霧', 'fog'], ['陰有大雨', 'heavy']]) assert.equal(kindOf(text), kind, text);

const station = (name, lat, lon, altitude, weather, temp) => ({
    StationName: name, ObsTime: { DateTime: '' }, GeoInfo: { StationAltitude: altitude, Coordinates: [{ CoordinateName: 'WGS84', StationLatitude: lat, StationLongitude: lon }] },
    WeatherElement: { Weather: weather, AirTemperature: temp, WindSpeed: '2.0' }
});
const seen = nearestStation({ records: { Station: [station('山上', 24.15, 120.68, '2000', '陰', '5'), station('故障', 24.15, 120.67, '80', '-99', '20'), station('平地', 24.2, 120.7, '80', '晴', '21.4')] } }, { lat: 24.15, lon: 120.67 });
assert.deepEqual([seen.station, seen.temp, seen.kind, seen.wind], ['平地', 21, 'clear', 7]);

const at = time => Date.parse(`2026-12-20T${time}:00+08:00`);
const span = (from, to, chance) => ({ StartTime: from, EndTime: to, ElementValue: [{ ProbabilityOfPrecipitation: chance }] });
const forecast = { records: { Locations: [{ Location: [{ WeatherElement: [
    { ElementName: '溫度', Time: [['15:00', '22'], ['18:00', '19'], ['21:00', '17']].map(([t, v]) => ({ DataTime: `2026-12-20T${t}:00+08:00`, ElementValue: [{ Temperature: v }] })) },
    { ElementName: '3小時降雨機率', Time: [
        span('2026-12-20T12:00:00+08:00', '2026-12-20T15:00:00+08:00', '100'), span('2026-12-20T15:00:00+08:00', '2026-12-20T18:00:00+08:00', '30'),
        span('2026-12-20T18:00:00+08:00', '2026-12-20T21:00:00+08:00', '40'), span('2026-12-20T21:00:00+08:00', '2026-12-21T00:00:00+08:00', '10')] }
] }] }] } };
assert.deepEqual(parseForecast(forecast, at('15:30')), { min: 17, max: 22, rainChance: 30, rainUntil: 18 }, '已經過去的時段不能算進降雨機率');
assert.deepEqual(parseForecast(forecast, at('17:30')).rainChance, 40, '剩不到一小時要連下一段一起看');
assert.equal(parseForecast(forecast, at('21:30')).rainUntil, 24);
console.log('✓ cwa 測試通過');

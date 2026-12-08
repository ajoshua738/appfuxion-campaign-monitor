import { SimulationEngine } from './engine';
import { loadDemoScenario } from './seed';
import { buildServer } from './server';

const port = Number(process.env.PORT ?? 4000);
// Development key only. The app sends it as "Authorization: Bearer <key>".
const apiKey = process.env.MOCK_API_KEY ?? 'dev-campaign-monitor-key';
const speed = Number(process.env.SIM_SPEED ?? 10);

const engine = new SimulationEngine({ speed });
loadDemoScenario(engine);
setInterval(() => engine.tick(), 1000);

const { app } = buildServer({ engine, apiKey, logger: process.env.LOG === '1' });

// 0.0.0.0 so the Android emulator (10.0.2.2) and phones on the same Wi-Fi can reach it.
app.listen({ port, host: '0.0.0.0' }).then(() => {
  console.log(`Mock Campaign Service on http://localhost:${port}`);
  console.log(`  control panel: http://localhost:${port}/admin`);
  console.log(`  emulator URL:  http://10.0.2.2:${port}`);
  console.log(`  API key:       ${apiKey}`);
  console.log(`  speed:         ${speed}x (simulated seconds per real second)`);
});

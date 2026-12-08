import 'dotenv/config';
import { requestWan2gp } from './server/src/services/videoGenerator.js';

try {
  await requestWan2gp('/health', {}, 5_000);
  console.log('Wan2GP passed the health check.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

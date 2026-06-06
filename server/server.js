import dotenv from 'dotenv';
dotenv.config();

import app from './app.js';
import { PORT } from './src/config/env.js';

app.listen(PORT, () => {
  console.log(`BenFashion API đang chạy trên cổng ${PORT}`);
});

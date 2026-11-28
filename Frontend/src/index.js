import { app } from "./app.js";

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`Server ready on port ${PORT}`);
});
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://localhost:4000"
    }
  }
});
import { app } from "./app.js";

app.listen(4000, () => {
  console.log("Server ready on port 4000");
});
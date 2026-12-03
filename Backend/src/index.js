import { app } from "./app.js";

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Server ready on port ${PORT}`);
  console.log("Server connected to database");
});
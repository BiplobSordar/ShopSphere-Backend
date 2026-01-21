import express from "express";
import cors from "cors";


import authRoutes from "./routes/auth.routes.js";



const app = express();



app.use(cors({
  origin: process.env.NEXT_PUBLIC_FRONTEND_URL || "http://localhost:3000",
  credentials: true, 
}));
app.use(express.json());
app.use("/api/auth", authRoutes);


app.get("/", (req, res) => {
  res.send("MongoDB backend server running ");
});

export default app;

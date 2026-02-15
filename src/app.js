// import express from "express";
// import cors from "cors";


// import authRoutes from "./routes/auth.routes.js";
// import userRoutes from "./routes/user.routes.js";



// const app = express();



// app.use(cors({
//   origin: process.env.NEXT_PUBLIC_FRONTEND_URL || "http://localhost:3000",
//   credentials: true,
// }));
// app.use(express.json());
// app.use("/api/auth", authRoutes);
// app.use("/api/users", userRoutes);


// app.get("/", (req, res) => {
//   res.send("MongoDB backend server running ");
// });

// export default app;

import dotenv from 'dotenv';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import cookieParser from 'cookie-parser';

// Import routes
import routes from './routes/index.js';

// Import error handler
import errorHandler from './middleware/errorHandler.js';
dotenv.config()
const app = express();

// Middleware
app.use(helmet());
app.use(compression());
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use(
  cors({
    origin: process.env.NEXT_PUBLIC_FRONTEND_URL|| 'http://localhost:3000',
    credentials: true,
  })
);



// Logging (dev only)
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Routes
app.use('/api', routes);

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
});



// Global error handler (must be last)
app.use(errorHandler);

export default app;

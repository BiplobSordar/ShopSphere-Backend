
import User from "../models/user.model.js";
import { generateTokens} from "../utils/token.js";
import jwt from "jsonwebtoken";






export const loginController = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password)
      return res.status(400).json({ message: "Email and password required" });

    const user = await User.findOne({ email });
    if (!user)
      return res.status(404).json({ message: "User not found" });

    if (!user.password)
      return res.status(400).json({ message: "Use OAuth login" });

    const isMatch = await user.comparePassword(password);
    if (!isMatch)
      return res.status(401).json({ message: "Invalid password" });


    const { accessToken, refreshToken } = generateTokens(user)



    


    res.status(200).json({ user, token: accessToken, refreshToken });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

export const oauthLoginController = async (req, res) => {
  if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
    throw new Error("JWT_SECRET or JWT_REFRESH_SECRET is missing in .env");
  }

  try {
    const { email, name, image, provider, providerId } = req.body;

    if (!email || !provider || !providerId)
      return res.status(400).json({ message: "Missing OAuth info" });

    let user = await User.findOne({ email });


    if (!user) {
      user = await User.create({
        email,
        name,
        image,
        provider,
        providerId,
        emailVerified: new Date(),
      });
    } else if (!user.provider) {

      user.provider = provider;
      user.providerId = providerId;
      await user.save();
    }


    const { accessToken, refreshToken } = generateTokens(user)
 



   

    return res.status(200).json({ user, token: accessToken, refreshToken });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
};


export const logoutController = async (req, res) => {
  try {

    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });

    return res.status(200).json({ message: "Logged out successfully" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
};



export const registerController = async (req, res) => {
  try {
    const { name, email, password, confirmPassword } = req.body;


    if (!name || !email || !password || !confirmPassword) {
      return res.status(400).json({ message: "All fields are required" });
    }



    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ message: "User with this email already exists" });
    }




    const newUser = await User.create({
      name,
      email,
      password,
      provider: "credentials",
    });




    return res.status(201).json({
      message: "Registration successful",
      success: true
    });
  } catch (err) {
    console.error("Register Error:", err);
    return res.status(500).json({ message: "Server error" });
  }
};









export const refreshTokenController = (req, res) => {
 


  const authHeader = req.headers.authorization;
  let refreshToken;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    refreshToken = authHeader.split(" ")[1];
  } else if (req.cookies?.refreshToken) {
    refreshToken = req.cookies.refreshToken;
  }

  if (!refreshToken) {
    return res.status(401).json({ message: "No refresh token provided" });
  }

  try {

    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

    const newAccessToken = jwt.sign(
      {
        userId: decoded.userId,
        email: decoded.email,
        role: decoded.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

  


    return res.status(200).json({
      accessToken: newAccessToken,

    });
  } catch (err) {
    console.error("Refresh token error:", err);
    return res.status(403).json({ message: "Invalid or expired refresh token" });
  }
};

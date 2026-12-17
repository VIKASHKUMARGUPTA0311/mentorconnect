require("dotenv").config();

const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const server = http.createServer(app);

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error("Supabase environment variables are missing.");
}

// Allow local frontend and deployed frontend
const allowedOrigins = [
  "http://localhost:3000",
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({ origin: allowedOrigins }));

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"]
  }
});

const sessionCodes = {};

app.get("/", (req, res) => {
  res.send("MentorConnect Server is running!");
});

// Create Supabase client using user's access token
function createUserClient(token) {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`
      }
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  });
}

// Convert session-12 or 12 into database ID 12
function getDatabaseSessionId(value) {
  const normalized = String(value || "").replace(/^session-/, "");
  const id = Number(normalized);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// Verify actual login and session membership
async function verifySession(token, requestedSessionId) {
  const dbSessionId = getDatabaseSessionId(requestedSessionId);

  if (!token || !dbSessionId) {
    throw new Error("Invalid login or session.");
  }

  const supabase = createUserClient(token);

  const { data: authData, error: authError } =
    await supabase.auth.getUser(token);

  if (authError || !authData.user) {
    throw new Error("Login verification failed. Please login again.");
  }

  const userId = authData.user.id;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", userId)
    .single();

  if (profileError || !profile) {
    throw new Error("User profile could not be verified.");
  }

  if (!["mentor", "student"].includes(profile.role)) {
    throw new Error("Invalid user role.");
  }

  const { data: session, error: sessionError } = await supabase
    .from("sessions")
    .select("id, mentor_id, student_id, status")
    .eq("id", dbSessionId)
    .maybeSingle();

  if (sessionError || !session) {
    throw new Error("Session not found or access denied.");
  }

  if (session.status !== "scheduled") {
    throw new Error("This session is not currently scheduled.");
  }

  const isMentor =
    profile.role === "mentor" && session.mentor_id === userId;

  const isStudent =
    profile.role === "student" && session.student_id === userId;

  if (!isMentor && !isStudent) {
    throw new Error("You are not assigned to this session.");
  }

  return {
    userId,
    userName: profile.full_name || authData.user.email || "User",
    role: profile.role,
    sessionId: String(session.id),
    roomId: `session-${session.id}`
  };
}

// Socket connection authentication
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Authentication token missing."));
    }

    const supabase = createClient(
      SUPABASE_URL,
      SUPABASE_ANON_KEY,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        }
      }
    );

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      return next(new Error("Invalid or expired login token."));
    }

    socket.data.authUserId = data.user.id;

    next();
  } catch (error) {
    console.error("Socket authentication failed:", error.message);
    next(new Error("Socket authentication failed."));
  }
});

io.on("connection", (socket) => {
  console.log("Authenticated connection:", socket.id);

  // Join session
  socket.on("join-session", async ({ sessionId } = {}) => {
    try {
      if (socket.data.sessionId) {
        socket.emit("session-error", "You have already joined a session.");
        return;
      }

      const token = socket.handshake.auth?.token;
      const verified = await verifySession(token, sessionId);

      if (verified.userId !== socket.data.authUserId) {
        throw new Error("Socket identity verification failed.");
      }

      const roomId = verified.roomId;

      const existingUsers = Array.from(
        io.sockets.adapter.rooms.get(roomId) || []
      )
        .map((id) => io.sockets.sockets.get(id))
        .filter((user) => user && user.data.userId);

      if (existingUsers.length >= 2) {
        socket.emit("session-error", "Session is full.");
        return;
      }

      const sameRoleExists = existingUsers.some(
        (user) => user.data.role === verified.role
      );

      if (sameRoleExists) {
        socket.emit(
          "session-error",
          `A ${verified.role} is already present in this session.`
        );
        return;
      }

      const sameUserExists = existingUsers.some(
        (user) => user.data.userId === verified.userId
      );

      if (sameUserExists) {
        socket.emit("session-error", "You are already in this session.");
        return;
      }

      socket.data.userId = verified.userId;
      socket.data.userName = verified.userName;
      socket.data.role = verified.role;
      socket.data.sessionId = verified.sessionId;
      socket.data.roomId = roomId;

      socket.join(roomId);

      if (sessionCodes[roomId] === undefined) {
        sessionCodes[roomId] =
          'console.log("Hello MentorConnect!");';
      }

      socket.emit("load-code", sessionCodes[roomId]);

      socket.emit(
        "session-users",
        existingUsers.map((user) => ({
          socketId: user.id,
          userName: user.data.userName,
          role: user.data.role
        }))
      );

      socket.to(roomId).emit("user-joined", {
        socketId: socket.id,
        userName: verified.userName,
        role: verified.role
      });

      console.log(
        `${verified.role}: ${verified.userName} joined ${roomId}`
      );
    } catch (error) {
      console.error("Session join failed:", error.message);
      socket.emit("session-error", error.message);
    }
  });

  // Verify socket belongs to an authorized room
  function getAuthorizedRoom() {
    const roomId = socket.data.roomId;

    if (!roomId || !socket.rooms.has(roomId)) {
      return null;
    }

    return roomId;
  }

  // Shared code editing
  socket.on("code-change", ({ code } = {}) => {
    const roomId = getAuthorizedRoom();

    if (!roomId || typeof code !== "string") return;
    if (code.length > 100000) return;

    sessionCodes[roomId] = code;
    socket.to(roomId).emit("receive-code", code);
  });

  // Real-time chat
  socket.on("chat-message", ({ message } = {}) => {
    const roomId = getAuthorizedRoom();

    if (!roomId || typeof message !== "string") return;

    const cleanMessage = message.trim();

    if (!cleanMessage || cleanMessage.length > 1000) return;

    const chatData = {
      id: `${Date.now()}-${socket.id}`,
      sender: socket.data.userName,
      role: socket.data.role,
      message: cleanMessage,
      time: new Date().toISOString()
    };

    io.to(roomId).emit("receive-chat-message", chatData);
  });

  // WebRTC offer
  socket.on("webrtc-offer", ({ offer } = {}) => {
    const roomId = getAuthorizedRoom();

    if (!roomId || !offer) return;

    socket.to(roomId).emit("webrtc-offer", {
      offer,
      from: socket.id
    });
  });

  // WebRTC answer
  socket.on("webrtc-answer", ({ answer } = {}) => {
    const roomId = getAuthorizedRoom();

    if (!roomId || !answer) return;

    socket.to(roomId).emit("webrtc-answer", {
      answer,
      from: socket.id
    });
  });

  // ICE candidates
  socket.on("webrtc-ice-candidate", ({ candidate } = {}) => {
    const roomId = getAuthorizedRoom();

    if (!roomId || !candidate) return;

    socket.to(roomId).emit("webrtc-ice-candidate", {
      candidate,
      from: socket.id
    });
  });

  // User disconnected
  socket.on("disconnect", () => {
    const roomId = socket.data.roomId;

    if (roomId) {
      socket.to(roomId).emit("user-left", {
        socketId: socket.id,
        userName: socket.data.userName,
        role: socket.data.role
      });
    }

    console.log("Disconnected:", socket.id);
  });
});

// IMPORTANT: Render provides PORT automatically.
// Locally, backend will use port 4000.
const PORT = process.env.PORT || 4000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`MentorConnect server running on port ${PORT}`);
});
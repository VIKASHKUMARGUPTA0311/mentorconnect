"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Editor from "@monaco-editor/react";
import { io, Socket } from "socket.io-client";
import { supabase } from "@/lib/supabase";

type Participant = {
  socketId: string;
  userName: string;
  role: string;
};

type ChatMessage = {
  id: string;
  sender: string;
  role: string;
  message: string;
  time: string;
};

export default function LiveSessionPage() {
  const router = useRouter();

  const socketRef = useRef<Socket | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  const pendingOfferRef =
    useRef<RTCSessionDescriptionInit | null>(null);

  const pendingCandidatesRef =
    useRef<RTCIceCandidateInit[]>([]);

  const [code, setCode] = useState(
    'console.log("Hello MentorConnect!");'
  );

  const [sessionId, setSessionId] = useState("");
  const [userName, setUserName] = useState("");
  const [role, setRole] = useState("");

  const [remoteName, setRemoteName] = useState("");
  const [remoteRole, setRemoteRole] = useState("");

  const [connectionStatus, setConnectionStatus] =
    useState("Connecting...");

  const [callStatus, setCallStatus] =
    useState("Waiting for participants");

  const [cameraOn, setCameraOn] = useState(true);
  const [micOn, setMicOn] = useState(true);

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [sessionError, setSessionError] = useState("");

  const [output, setOutput] = useState<string[]>([
    "Welcome to MentorConnect Terminal!",
    "Write JavaScript code and click Run Code."
  ]);

  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let activeSocket: Socket | null = null;
    let activePeer: RTCPeerConnection | null = null;

    async function initializeSession() {
      try {
        // Verify actual Supabase login
        const { data: sessionData, error: sessionAuthError } =
          await supabase.auth.getSession();

        if (sessionAuthError || !sessionData.session) {
          router.replace("/login");
          return;
        }

        const accessToken = sessionData.session.access_token;

        // Fetch verified user profile
        const { data: profile, error: profileError } =
          await supabase
            .from("profiles")
            .select("id, full_name, role")
            .eq("id", sessionData.session.user.id)
            .single();

        if (profileError || !profile) {
          setSessionError("User profile verification failed.");
          return;
        }

        if (!["mentor", "student"].includes(profile.role)) {
          setSessionError("Invalid user role.");
          return;
        }

        if (cancelled) return;

        const params = new URLSearchParams(window.location.search);
        const roomId = params.get("sessionId");

        if (!roomId) {
          setSessionError("Session ID missing. Please open a scheduled session.");
          return;
        }

        setSessionId(roomId);
        setUserName(
          profile.full_name || sessionData.session.user.email || "User"
        );
        setRole(profile.role);

        // Send verified Supabase token during Socket.IO handshake
        const socket = io("http://localhost:4000", {
          auth: {
            token: accessToken
          }
        });

        activeSocket = socket;
        socketRef.current = socket;

        const peer = new RTCPeerConnection({
          iceServers: [
            { urls: "stun:stun.l.google.com:19302" },
            { urls: "stun:stun1.l.google.com:19302" }
          ]
        });

        activePeer = peer;
        peerRef.current = peer;

        peer.onicecandidate = (event) => {
          if (event.candidate) {
            socket.emit("webrtc-ice-candidate", {
              candidate: event.candidate
            });
          }
        };

        peer.ontrack = (event) => {
          if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = event.streams[0];
            setCallStatus("Video connected");
          }
        };

        peer.onconnectionstatechange = () => {
          if (peer.connectionState === "connected") {
            setCallStatus("Video connected");
          } else if (peer.connectionState === "failed") {
            setCallStatus("Connection failed");
          } else if (peer.connectionState === "disconnected") {
            setCallStatus("Participant disconnected");
          }
        };

        socket.on("connect", () => {
          setConnectionStatus("Connected");

          // Backend verifies token, profile and session membership
          socket.emit("join-session", {
            sessionId: roomId
          });
        });

        socket.on("connect_error", (error) => {
          console.error("Socket connection error:", error);
          setConnectionStatus("Connection failed");
          setSessionError(
            "Backend connection failed. Please check the server."
          );
        });

        socket.on("disconnect", () => {
          setConnectionStatus("Disconnected");
        });

        socket.on("session-error", (errorMessage: string) => {
          setSessionError(errorMessage);
          socket.disconnect();
          setConnectionStatus("Access denied");
        });

        // Shared code
        socket.on("load-code", (sharedCode: string) => {
          setCode(sharedCode);
        });

        socket.on("receive-code", (updatedCode: string) => {
          setCode(updatedCode);
        });

        socket.on("session-users", (users: Participant[]) => {
          if (users.length > 0) {
            setRemoteName(users[0].userName);
            setRemoteRole(users[0].role);
          }
        });

        socket.on("user-joined", (participant: Participant) => {
          setRemoteName(participant.userName);
          setRemoteRole(participant.role);
        });

        // Real-time chat
        socket.on("receive-chat-message", (chatData: ChatMessage) => {
          setMessages((previous) => {
            if (previous.some((item) => item.id === chatData.id)) {
              return previous;
            }

            return [...previous, chatData];
          });
        });

        // WebRTC offer
        socket.on("webrtc-offer", async ({ offer }) => {
          if (!localStreamRef.current) {
            pendingOfferRef.current = offer;
            setCallStatus("Incoming call - start your camera");
            return;
          }

          try {
            await peer.setRemoteDescription(
              new RTCSessionDescription(offer)
            );

            const answer = await peer.createAnswer();
            await peer.setLocalDescription(answer);

            socket.emit("webrtc-answer", { answer });

            for (const candidate of pendingCandidatesRef.current) {
              await peer.addIceCandidate(
                new RTCIceCandidate(candidate)
              );
            }

            pendingCandidatesRef.current = [];
            setCallStatus("Connecting video...");
          } catch (error) {
            console.error("Offer error:", error);
            setCallStatus("Could not answer call");
          }
        });

        // WebRTC answer
        socket.on("webrtc-answer", async ({ answer }) => {
          try {
            if (peer.signalingState !== "have-local-offer") return;

            await peer.setRemoteDescription(
              new RTCSessionDescription(answer)
            );

            for (const candidate of pendingCandidatesRef.current) {
              await peer.addIceCandidate(
                new RTCIceCandidate(candidate)
              );
            }

            pendingCandidatesRef.current = [];
          } catch (error) {
            console.error("Answer error:", error);
          }
        });

        // ICE candidate
        socket.on("webrtc-ice-candidate", async ({ candidate }) => {
          try {
            if (peer.remoteDescription) {
              await peer.addIceCandidate(
                new RTCIceCandidate(candidate)
              );
            } else {
              pendingCandidatesRef.current.push(candidate);
            }
          } catch (error) {
            console.error("ICE error:", error);
          }
        });

        // Participant left
        socket.on("user-left", () => {
          setRemoteName("");
          setRemoteRole("");
          setCallStatus("Participant disconnected");

          if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = null;
          }
        });
      } catch (error) {
        console.error("Session initialization error:", error);
        if (!cancelled) {
          setSessionError("Could not initialize the live session.");
        }
      }
    }

    initializeSession();

    return () => {
      cancelled = true;

      activeSocket?.disconnect();
      activePeer?.close();

      localStreamRef.current?.getTracks().forEach(
        (track) => track.stop()
      );

      socketRef.current = null;
      peerRef.current = null;
      localStreamRef.current = null;
    };
  }, [router]);

  // Start camera and call
  async function startCall() {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        alert("Camera access requires localhost or HTTPS.");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });

      localStreamRef.current = stream;

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      const peer = peerRef.current;
      const socket = socketRef.current;

      if (!peer || !socket?.connected || !sessionId) {
        alert("Session connection is not ready.");
        stream.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
        return;
      }

      stream.getTracks().forEach((track) => {
        peer.addTrack(track, stream);
      });

      setCameraOn(true);
      setMicOn(true);
      setCallStatus("Camera and microphone ready");

      if (pendingOfferRef.current) {
        const offer = pendingOfferRef.current;
        pendingOfferRef.current = null;

        await peer.setRemoteDescription(
          new RTCSessionDescription(offer)
        );

        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);

        socket.emit("webrtc-answer", { answer });

        for (const candidate of pendingCandidatesRef.current) {
          await peer.addIceCandidate(
            new RTCIceCandidate(candidate)
          );
        }

        pendingCandidatesRef.current = [];
        setCallStatus("Connecting video...");
        return;
      }

      if (role === "mentor" && remoteName) {
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);

        socket.emit("webrtc-offer", { offer });

        setCallStatus("Calling student...");
      } else {
        setCallStatus("Waiting for mentor to start the call...");
      }
    } catch (error) {
      console.error("Camera error:", error);
      alert("Camera ya microphone permission check karo.");
    }
  }

  // Camera control
  function toggleCamera() {
    const stream = localStreamRef.current;

    if (!stream) {
      alert("Pehle Start Call dabao.");
      return;
    }

    const newValue = !cameraOn;

    stream.getVideoTracks().forEach((track) => {
      track.enabled = newValue;
    });

    setCameraOn(newValue);
  }

  // Microphone control
  function toggleMic() {
    const stream = localStreamRef.current;

    if (!stream) {
      alert("Pehle Start Call dabao.");
      return;
    }

    const newValue = !micOn;

    stream.getAudioTracks().forEach((track) => {
      track.enabled = newValue;
    });

    setMicOn(newValue);
  }

  // Shared code
  function handleCodeChange(value: string | undefined) {
    const updatedCode = value || "";
    setCode(updatedCode);

    socketRef.current?.emit("code-change", {
      code: updatedCode
    });
  }

  // Real-time chat
  function sendMessage(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const cleanMessage = message.trim();

    if (!cleanMessage) return;

    if (!socketRef.current?.connected) {
      alert("Server se connection nahi hai.");
      return;
    }

    socketRef.current.emit("chat-message", {
      message: cleanMessage
    });

    setMessage("");
  }

  // Run JavaScript code in a Web Worker
  async function runCode() {
    setIsRunning(true);
    setOutput([]);

    const logs: string[] = [];

    try {
      const workerCode = `
        self.onmessage = function(event) {
          const code = event.data;

          const safeConsole = {
            log: (...args) => self.postMessage({
              type: "log",
              value: args.map(String).join(" ")
            }),
            error: (...args) => self.postMessage({
              type: "error",
              value: args.map(String).join(" ")
            }),
            warn: (...args) => self.postMessage({
              type: "warn",
              value: args.map(String).join(" ")
            })
          };

          try {
            const result = new Function(
              "console",
              '"use strict"; return (function() {' + code + '\\n}).call(undefined);'
            )(safeConsole);

            if (result !== undefined) {
              self.postMessage({
                type: "result",
                value: String(result)
              });
            }

            self.postMessage({ type: "done" });
          } catch (error) {
            self.postMessage({
              type: "error",
              value: error.message
            });
            self.postMessage({ type: "done" });
          }
        };
      `;

      const blob = new Blob([workerCode], {
        type: "application/javascript"
      });

      const workerUrl = URL.createObjectURL(blob);
      const worker = new Worker(workerUrl);

      const timeout = window.setTimeout(() => {
        worker.terminate();
        URL.revokeObjectURL(workerUrl);

        setOutput((previous) => [
          ...previous,
          "Execution stopped: Time limit exceeded."
        ]);

        setIsRunning(false);
      }, 3000);

      worker.onmessage = (event) => {
        const data = event.data;

        if (data.type === "done") {
          window.clearTimeout(timeout);
          worker.terminate();
          URL.revokeObjectURL(workerUrl);

          setIsRunning(false);

          if (logs.length === 0) {
            setOutput(["Execution completed. No output."]);
          } else {
            setOutput([...logs]);
          }

          return;
        }

        logs.push(
          data.type === "result"
            ? `Result: ${data.value}`
            : data.type === "error"
            ? `Error: ${data.value}`
            : data.value
        );
      };

      worker.onerror = (event) => {
        window.clearTimeout(timeout);
        worker.terminate();
        URL.revokeObjectURL(workerUrl);

        setOutput([`Error: ${event.message}`]);
        setIsRunning(false);
      };

      worker.postMessage(code);
    } catch (error) {
      setOutput([
        `Error: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      ]);

      setIsRunning(false);
    }
  }

  function clearOutput() {
    setOutput([]);
  }

  // End session
  function endCall() {
    localStreamRef.current?.getTracks().forEach(
      (track) => track.stop()
    );

    peerRef.current?.close();
    socketRef.current?.disconnect();

    router.push(
      role === "mentor"
        ? "/mentor-dashboard"
        : "/dashboard"
    );
  }

  // Session error
  if (sessionError) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="bg-slate-900 border border-red-500 rounded-2xl p-8 max-w-md w-full text-center">
          <h1 className="text-2xl font-bold text-red-400 mb-4">
            Session Access Denied
          </h1>

          <p className="text-slate-300 mb-6">
            {sessionError}
          </p>

          <button
            onClick={() =>
              router.push(
                role === "mentor"
                  ? "/mentor-dashboard"
                  : "/dashboard"
              )
            }
            className="bg-blue-600 px-5 py-3 rounded-lg"
          >
            Back to Dashboard
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0b1120] text-white p-3">

      {/* HEADER */}
      <header className="flex flex-wrap justify-between items-center gap-3 bg-[#111827] border border-slate-700 rounded-lg p-3 mb-3">
        <div>
          <h1 className="text-xl font-bold text-blue-400">
            MentorConnect
          </h1>

          <p className="text-xs text-slate-400">
            One-to-One Live Mentorship Room
          </p>

          <p className="text-xs text-slate-400">
            Session ID: {sessionId}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm text-green-400">
            ● {connectionStatus}
          </span>

          <button
            onClick={endCall}
            className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg"
          >
            End Session
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 xl:grid-cols-12 gap-3">

        {/* CODE EDITOR AND TERMINAL */}
        <div className="xl:col-span-7 bg-[#1e1e1e] border border-slate-700 rounded-lg overflow-hidden">

          <div className="flex justify-between items-center bg-[#252526] p-3">
            <span className="font-semibold">
              💻 Shared Code Editor
            </span>

            <span className="text-xs text-green-400">
              ● Live Collaboration
            </span>
          </div>

          <div className="h-[440px]">
            <Editor
              height="100%"
              language="javascript"
              theme="vs-dark"
              value={code}
              onChange={handleCodeChange}
              options={{
                fontSize: 14,
                minimap: { enabled: true },
                automaticLayout: true,
                wordWrap: "on",
                scrollBeyondLastLine: false,
                tabSize: 2,
                padding: { top: 15 }
              }}
            />
          </div>

          <div className="bg-[#252526] border-t border-black p-3 flex gap-3">
            <button
              onClick={runCode}
              disabled={isRunning}
              className="bg-green-600 hover:bg-green-700 disabled:opacity-50 px-5 py-2 rounded-lg text-sm font-semibold"
            >
              {isRunning ? "Running..." : "▶ Run Code"}
            </button>

            <button
              onClick={clearOutput}
              className="bg-slate-700 hover:bg-slate-600 px-5 py-2 rounded-lg text-sm"
            >
              Clear Output
            </button>
          </div>

          <div className="bg-[#181818] border-t border-black">
            <div className="px-4 py-3 text-xs text-white border-b border-slate-700">
              TERMINAL / OUTPUT
            </div>

            <div className="h-36 overflow-y-auto p-4 font-mono text-sm">
              {output.length === 0 ? (
                <p className="text-slate-500">
                  No output yet.
                </p>
              ) : (
                output.map((line, index) => (
                  <p
                    key={index}
                    className={
                      line.startsWith("Error:")
                        ? "text-red-400 mb-1"
                        : "text-green-400 mb-1"
                    }
                  >
                    {line}
                  </p>
                ))
              )}
            </div>
          </div>
        </div>

        {/* VIDEO AND CHAT */}
        <div className="xl:col-span-5 flex flex-col gap-3">

          <div className="grid grid-cols-2 gap-3">

            <div className="bg-[#111827] border border-slate-700 rounded-lg p-3">
              <h2 className="font-semibold text-sm mb-3">
                {role === "mentor" ? "👨‍🏫 Mentor" : "👨‍🎓 Student"} (You)
              </h2>

              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-40 bg-black rounded-lg object-cover"
              />

              <p className="text-xs text-slate-400 mt-2">
                {userName}
              </p>
            </div>

            <div className="bg-[#111827] border border-slate-700 rounded-lg p-3">
              <h2 className="font-semibold text-sm mb-3">
                {remoteRole === "mentor"
                  ? "👨‍🏫 Mentor"
                  : remoteRole === "student"
                  ? "👨‍🎓 Student"
                  : "Waiting for participant"}
              </h2>

              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="w-full h-40 bg-black rounded-lg object-cover"
              />

              <p className="text-xs text-slate-400 mt-2">
                {remoteName || "Waiting for participant"}
              </p>
            </div>
          </div>

          <div className="bg-[#111827] border border-slate-700 rounded-lg p-3 text-center">
            <p className="text-sm text-green-400 mb-3">
              {callStatus}
            </p>

            <div className="flex justify-center flex-wrap gap-2">
              <button
                onClick={startCall}
                className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded-lg text-sm"
              >
                Start Call
              </button>

              <button
                onClick={toggleCamera}
                className="bg-slate-700 hover:bg-slate-600 px-4 py-2 rounded-lg text-sm"
              >
                {cameraOn ? "Turn Camera Off" : "Turn Camera On"}
              </button>

              <button
                onClick={toggleMic}
                className="bg-slate-700 hover:bg-slate-600 px-4 py-2 rounded-lg text-sm"
              >
                {micOn ? "Mute" : "Unmute"}
              </button>
            </div>
          </div>

          {/* CHAT */}
          <div className="bg-[#111827] border border-slate-700 rounded-lg p-3 flex flex-col min-h-[250px]">
            <h2 className="font-semibold text-sm mb-3">Chat</h2>

            <div className="flex-1 max-h-52 overflow-y-auto space-y-2 mb-3">
              {messages.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No messages yet.
                </p>
              ) : (
                messages.map((chatMessage) => (
                  <div
                    key={chatMessage.id}
                    className="bg-slate-800 border border-slate-700 rounded-lg p-2"
                  >
                    <p className="text-xs text-slate-400">
                      {chatMessage.sender} · {chatMessage.role} · {chatMessage.time}
                    </p>

                    <p className="text-sm mt-1">
                      {chatMessage.message}
                    </p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={sendMessage} className="flex gap-2">
              <input
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Type a message..."
                className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-500"
              />

              <button
                type="submit"
                className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg text-sm"
              >
                Send
              </button>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}
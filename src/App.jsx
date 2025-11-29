import { useState, useRef, useEffect } from "react";

function App() {
    const [recording, setRecording] = useState(false);
    const [text, setText] = useState("");
    const [loginStatus, setLoginStatus] = useState(null);
    const mediaRecorderRef = useRef(null);
    const audioChunksRef = useRef([]);
    const streamRef = useRef(null);

    // ---------------------
    // Start Recording
    // ---------------------
    const startRecording = async () => {
        setText("");
        audioChunksRef.current = [];

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        const mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" });

        mediaRecorder.ondataavailable = (e) => {
            audioChunksRef.current.push(e.data);
        };

        mediaRecorder.onstop = async () => {
            const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
            await sendAudio(blob);
        };

        mediaRecorderRef.current = mediaRecorder;
        mediaRecorder.start();
        setRecording(true);
    };

    // ---------------------
    // Stop Recording
    // ---------------------
    const stopRecording = () => {
        const mediaRecorder = mediaRecorderRef.current;
        const stream = streamRef.current;
        if (!mediaRecorder) return;

        // only stop if recorder is active/recording
        if (mediaRecorder.state === "recording" || mediaRecorder.state === "paused") {
            mediaRecorder.stop();
        }

        // stop all tracks to release the microphone
        if (stream) {
            stream.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
        }

        mediaRecorderRef.current = null;
        setRecording(false);
    };

    // ---------------------
    // Send audio to backend
    // ---------------------
    const sendAudio = async (blob) => {
        const formData = new FormData();
        formData.append("file", blob, "recording.webm");

        const response = await fetch("http://localhost:8000/recognize", {
            method: "POST",
            body: formData,
        });

        const result = await response.json();
        setText(JSON.stringify(result) || "(no text recognized)");
    };

    useEffect(() => {
        const checkServer = async () => {
            const loginURL = "http://localhost:8000/login";
            try {
                const res = await fetch(loginURL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ check: true }),
                });

                if (!res.ok) {
                    console.log("login failed: ", res)
                    setLoginStatus({logged: false});
                } else {
                    const json = await res.json();
                    console.log("login status: ", json.logged);
                    setLoginStatus({logged: !!json.logged});
                }
            } catch (err) {
                // try next
                console.log("login failed: ", err);
                setLoginStatus({logged: false});
            }

        };

        checkServer();
    }, []);

    return (
        <div style={{
            padding: "24px",
            fontFamily: "Arial",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "12px",
            margin: "0 auto",
            boxSizing: "border-box",
        }}>
            <h1>Calendar Assistant</h1>
            <p>Vosk STT + Ollama NLP + PlayWright</p>
            
             <div style={{ fontSize: 12, marginBottom: 8, color: loginStatus?.logged ? "green" : "red" }}>
                {loginStatus === null
                    ? "Checking Google account link status..."
                    : loginStatus.logged
                    ? `Google account linked`
                    : `Google account unlinked`}
            </div>
            <button onClick={recording ? stopRecording : startRecording}
            style={{
                    border: "2px solid #007bff",
                    borderRadius: 6,
                    padding: "8px 12px",
                    background: recording ? "#ffecec" : "#ffffff",
                    color: "black",
                    cursor: "pointer",
                }}>
                {recording ? "Stop Recording" : "Start Recording"}
            </button>
            <h3>Transcript:</h3>
            <div
                style={{
                    padding: "10px",
                    background: "#f2f2f2",
                    color: "black",
                    minHeight: "100px",
                    width: "400px",
                    whiteSpace: "pre-wrap",
                }}
            >
                {text}
            </div>
        </div>
    );
}

export default App;

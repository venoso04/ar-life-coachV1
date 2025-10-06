let ws;
let mediaRecorder;
let audioChunks = [];
let isRecording = false;

// Initialize WebSocket connection
function initWebSocket() {
    ws = new WebSocket(`ws://${window.location.host}`);  // Ensure WebSocket connection is made correctly

    ws.onopen = () => {
        console.log('Connected to server');
        updateStatus('متصل بالخادم');
    };
    
    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleServerMessage(data);
    };
    
    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        updateStatus('خطأ في الاتصال');
    };
    
    ws.onclose = () => {
        console.log('Disconnected from server');
        updateStatus('انقطع الاتصال');
        setTimeout(initWebSocket, 3000);  // Reconnect after 3s
    };
}

function handleServerMessage(data) {
    switch (data.type) {
        case 'connected':
            addMessage('assistant', data.message);
            break;
        case 'status':
            updateStatus(data.message);
            break;
        case 'transcription':
            addMessage('user', data.text);
            break;
        case 'ai_response':
            addMessage('assistant', data.text);
            break;
        case 'audio_response':
            playAudio(data.audio);
            updateStatus('');
            break;
        case 'error':
            updateStatus(data.message);
            break;
    }
}

function addMessage(role, text) {
    const chatContainer = document.getElementById('chatContainer');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;
    messageDiv.textContent = text;
    chatContainer.appendChild(messageDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

function updateStatus(message) {
    document.getElementById('status').textContent = message;
}

function playAudio(base64Audio) {
    const audio = new Audio(`data:audio/mp3;base64,${base64Audio}`);
    audio.play();
}

// Recording functionality
document.getElementById('recordBtn').addEventListener('click', async () => {
    if (!isRecording) {
        await startRecording();
    }
});

document.getElementById('stopBtn').addEventListener('click', () => {
    stopRecording();
});

async function startRecording() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];
        
        mediaRecorder.ondataavailable = (event) => {
            audioChunks.push(event.data);
        };
        
        mediaRecorder.onstop = async () => {
            const audioBlob = new Blob(audioChunks, { type: 'audio/wav' });
            const reader = new FileReader();
            reader.readAsDataURL(audioBlob);
            reader.onloadend = () => {
                const base64Audio = reader.result.split(',')[1];
                ws.send(JSON.stringify({
                    type: 'audio',
                    audio: base64Audio
                }));
            };
        };
        
        mediaRecorder.start();
        isRecording = true;
        
        document.getElementById('recordBtn').style.display = 'none';
        document.getElementById('stopBtn').style.display = 'flex';
        document.getElementById('recordBtn').classList.add('recording');
        updateStatus('جاري التسجيل...');
        
    } catch (error) {
        console.error('Error accessing microphone:', error);
        updateStatus('فشل الوصول إلى الميكروفون');
    }
}

function stopRecording() {
    if (mediaRecorder && isRecording) {
        mediaRecorder.stop();
        mediaRecorder.stream.getTracks().forEach(track => track.stop());
        isRecording = false;
        
        document.getElementById('recordBtn').style.display = 'flex';
        document.getElementById('stopBtn').style.display = 'none';
        document.getElementById('recordBtn').classList.remove('recording');
        updateStatus('جاري المعالجة...');
    }
}

// Text input functionality
document.getElementById('sendTextBtn').addEventListener('click', () => {
    sendTextMessage();
});

document.getElementById('textInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        sendTextMessage();
    }
});

function sendTextMessage() {
    const input = document.getElementById('textInput');
    const text = input.value.trim();
    
    if (text) {
        ws.send(JSON.stringify({
            type: 'text',
            text: text
        }));
        input.value = '';
        updateStatus('جاري المعالجة...');
    }
}

// Initialize on page load
initWebSocket();

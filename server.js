const express = require('express');
const https = require('https');
const fs = require('fs');
const socketIo = require('socket.io');

const app = express();
const options = {
    key: fs.readFileSync('key.pem'),
    cert: fs.readFileSync('cert.pem')
};
const server = https.createServer(options, app);
const io = socketIo(server, {
    cors: { origin: "*" }
});

app.use(express.static(__dirname));

let waitingSocket = null;

io.on('connection', (socket) => {
    console.log(`🟢 New client: ${socket.id}`);

    if (waitingSocket && waitingSocket !== socket) {
        const partnerA = waitingSocket;
        const partnerB = socket;

        partnerA.emit('paired', { initiator: true, partnerId: partnerB.id });
        partnerB.emit('paired', { initiator: false, partnerId: partnerA.id });

        waitingSocket = null;
        console.log(`🤝 Paired ${partnerA.id} with ${partnerB.id}`);
    } else {
        waitingSocket = socket;
        socket.emit('waiting', 'Looking for another peer...');
        console.log(`⏳ ${socket.id} waiting`);
    }

    socket.on('signal', ({ to, signal }) => {
        const target = io.sockets.sockets.get(to);
        if (target) target.emit('signal', signal);
    });

    socket.on('disconnect', () => {
        if (waitingSocket === socket) waitingSocket = null;
        console.log(`🔴 Disconnected: ${socket.id}`);
    });
});

const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 HTTPS signaling server running on https://localhost:${PORT}`);
    console.log(`👉 Access from your phone using https://<YOUR_COMPUTER_IP>:${PORT}`);
    console.log(`⚠️ You'll see a security warning — accept it (self-signed cert).`);
});
# 📞 WebRTC Signaling Server

A simple and clean signaling server for WebRTC video calling apps. Think of it as a "phone operator" that helps people find each other before they start talking!

## 🎯 What Does This Do?

This server helps two (or more) people connect to start a video call. It:
- ✅ Creates and manages meeting rooms
- ✅ Passes connection info between users (WebRTC signaling)
- ✅ Handles chat messages
- ✅ Works with Flutter apps AND web browsers
- ❌ Does NOT handle video/audio (that goes peer-to-peer between users)

## 🛠️ Tech Stack

- **Node.js** (v18+) - JavaScript runtime
- **Express.js** - Web server
- **Socket.io** - Real-time communication
- **CORS** - Allow cross-origin requests

## 📁 File Structure

```
signaling-server/
├── package.json       # Dependencies and scripts
├── server.js          # Main server code
├── .env.example       # Example environment variables
├── .gitignore         # Files to ignore in git
├── Procfile           # For Railway deployment
└── README.md          # This file!
```

## 🚀 Quick Start (Local Testing)

### Step 1: Install Node.js

Make sure you have Node.js version 18 or higher installed.
- Check version: `node --version`
- Download from: https://nodejs.org/

### Step 2: Install Dependencies

Open a terminal in the `signaling-server` folder and run:

```bash
npm install
```

This downloads all the required packages (Express, Socket.io, etc.)

### Step 3: Create .env File (Optional)

Copy the example file:
```bash
cp .env.example .env
```

You can change the PORT if you want (default is 3000).

### Step 4: Start the Server

```bash
npm start
```

You should see:
```
🚀 WebRTC Signaling Server is running!
📡 Port: 3000
🌍 Local: http://localhost:3000
```

### Step 5: Test It!

Open your browser and go to: http://localhost:3000

You should see:
```json
{
  "status": "ok",
  "message": "WebRTC Signaling Server is running! 🚀",
  "activeRooms": 0,
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

**Congratulations!** 🎉 Your server is running!

## 🧪 How to Test If It's Working

### Test 1: Check Health Endpoint

```bash
# Windows PowerShell
Invoke-RestMethod -Uri http://localhost:3000

# Or just open in browser
http://localhost:3000
```

### Test 2: Check Stats

```bash
http://localhost:3000/stats
```

This shows active rooms and users.

### Test 3: Test Socket.io Connection

You can use a Socket.io client library or test with your Flutter/web app.

**Example events to emit from your app:**

1. **Create a room:**
```javascript
socket.emit('create-room', { userName: 'John' }, (response) => {
  console.log(response); // { success: true, roomId: 'ABC123XY' }
});
```

2. **Join a room:**
```javascript
socket.emit('join-room', { roomId: 'ABC123XY', userName: 'Jane' });
```

3. **Send chat message:**
```javascript
socket.emit('chat-message', {
  roomId: 'ABC123XY',
  message: 'Hello everyone!',
  userName: 'John'
});
```

## 🌐 Deploy to Railway (FREE!)

Railway is a free hosting platform that's perfect for this server.

### Step-by-Step Deployment:

#### 1. Create Railway Account
- Go to: https://railway.app/
- Click "Sign Up with GitHub"
- Authorize Railway to access your GitHub

#### 2. Push Code to GitHub (if not already)

```bash
# In your signaling-server folder:
git init
git add .
git commit -m "Initial commit - WebRTC signaling server"

# Create a new repo on GitHub, then:
git remote add origin YOUR_GITHUB_REPO_URL
git push -u origin main
```

#### 3. Deploy to Railway

1. Go to https://railway.app/
2. Click **"New Project"**
3. Select **"Deploy from GitHub repo"**
4. Choose your repository
5. Railway will auto-detect it's a Node.js app
6. Click **"Deploy"**

**That's it!** Railway will:
- Install dependencies
- Start your server
- Give you a public URL

#### 4. Get Your Server URL

1. In Railway dashboard, click on your project
2. Go to **"Settings"** tab
3. Click **"Generate Domain"**
4. You'll get a URL like: `https://your-app-name.up.railway.app`

**SAVE THIS URL!** You'll need it in your Flutter app.

### Environment Variables (Railway)

Railway automatically sets the `PORT` variable, so you don't need to do anything!

If you want to add custom variables:
1. Go to project settings
2. Click "Variables" tab
3. Add your variables

## 📱 Use in Your Flutter App

In your Flutter app, connect to the server like this:

```dart
import 'package:socket_io_client/socket_io_client.dart' as IO;

// Use your Railway URL here!
IO.Socket socket = IO.io('https://your-app-name.up.railway.app', 
  IO.OptionBuilder()
    .setTransports(['websocket', 'polling'])
    .disableAutoConnect()
    .build()
);

socket.connect();

// Create a room
socket.emit('create-room', {'userName': 'John'});

// Listen for room created
socket.on('room-created', (data) {
  print('Room ID: ${data['roomId']}');
});
```

## 🌐 Use in Web Browser

```javascript
import { io } from 'socket.io-client';

// Use your Railway URL here!
const socket = io('https://your-app-name.up.railway.app');

// Create a room
socket.emit('create-room', { userName: 'John' }, (response) => {
  console.log('Room created:', response.roomId);
});

// Listen for new users
socket.on('user-joined', (data) => {
  console.log(`${data.userName} joined!`);
});
```

## 📡 Socket.io Events Reference

### Events You Send (Client → Server):

| Event | Data | Description |
|-------|------|-------------|
| `create-room` | `{ userName }` | Create a new room |
| `join-room` | `{ roomId, userName }` | Join existing room |
| `leave-room` | `{ roomId }` | Leave current room |
| `offer` | `{ to, offer }` | Send WebRTC offer |
| `answer` | `{ to, answer }` | Send WebRTC answer |
| `ice-candidate` | `{ to, candidate }` | Send ICE candidate |
| `chat-message` | `{ roomId, message, userName }` | Send chat message |

### Events You Receive (Server → Client):

| Event | Data | Description |
|-------|------|-------------|
| `room-created` | `{ roomId }` | Room successfully created |
| `user-joined` | `{ socketId, userName }` | Someone joined your room |
| `user-left` | `{ socketId, userName }` | Someone left your room |
| `existing-users` | `[{ socketId, userName }, ...]` | Users already in room |
| `offer` | `{ from, userName, offer }` | Received WebRTC offer |
| `answer` | `{ from, answer }` | Received WebRTC answer |
| `ice-candidate` | `{ from, candidate }` | Received ICE candidate |
| `chat-message` | `{ from, userName, message, timestamp }` | New chat message |

## 🐛 Troubleshooting

### Server won't start
- Make sure Node.js v18+ is installed: `node --version`
- Delete `node_modules` and run `npm install` again
- Check if port 3000 is already in use

### Can't connect from Flutter app
- Make sure server is running
- Check the URL (use Railway URL, not localhost)
- Make sure CORS is enabled (it is by default)
- Check your internet connection

### Railway deployment failed
- Make sure `package.json` has `"start": "node server.js"`
- Check Railway logs for errors
- Verify all dependencies are in `package.json`

## 📊 Monitor Your Server

### Railway Dashboard
- See real-time logs
- Monitor CPU and memory usage
- View deployment history

### Server Endpoints
- Health check: `https://your-url.up.railway.app/`
- Stats: `https://your-url.up.railway.app/stats`

## 🎓 How It Works (Simple Explanation)

1. **User A** creates a room → Server generates unique room ID
2. **User B** joins using room ID → Server tells User A that User B joined
3. **Users exchange connection info** → Server passes messages between them
4. **Direct connection established** → Users now talk peer-to-peer
5. **Server steps back** → Video/audio goes directly between users

The server is just the "matchmaker" - it doesn't handle any video!

## 🔒 Security Notes

- Currently allows all origins (for development)
- For production, restrict CORS to your app's domain
- Consider adding authentication
- Rate limiting recommended for production

## 📝 License

MIT - Do whatever you want with this code!

## 💡 Need Help?

- Check Railway logs for errors
- Test locally first before deploying
- Make sure your Flutter app uses the correct server URL

---

**Made with ❤️ for your video calling app!**

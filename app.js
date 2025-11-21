const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const session = require('express-session');
const sharedSession = require("express-socket.io-session");
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const User = require('./user');
const messages = require('./database');
const frenzy = require('./dash');

const app = express();
const server = http.createServer(app);
const io = socketIO(server);

// -------------------- MIDDLEWARE --------------------
app.use(express.urlencoded({ extended: false }));
app.use(express.static('/img'));
app.set('view engine', 'ejs');

const sessionMiddleware = session({
    saveUninitialized: false,
    secret: 'shit_stuff',
    resave: false
});

app.use(sessionMiddleware);

// share session with socket.io
io.use(sharedSession(sessionMiddleware, { autoSave: true }));

// -------------------- DB CONNECT --------------------
mongoose.connect('mongodb+srv://netninja:test1234@bookstore.dujrn.mongodb.net/?appName=bookstore', {
    useNewUrlParser: true,
    useUnifiedTopology: true,
}).then(() => console.log("MongoDB Connected"))
  .catch(err => console.log(err));

// -------------------- AUTH --------------------
function authenticate(req, res, next) {
    if (!req.session.userId) return res.redirect('/login');
    next();
}

// -------------------- ROUTES --------------------

// Home
app.get('/', authenticate, async (req, res) => {
    const users = await User.find();
    const friends = await frenzy.find({ userId: req.session.userId });
    const user = await User.findById(req.session.userId);

      const notifications = await messages.find({
      receiver: req.session.userId,
      isRead: false,
    }).populate("senderId", "username");

    res.render('index', { users, user,notifications , freinds: friends });
});
app.get('/delete-chat/:id' , authenticate , async(req,res) => {
    const {id} =  req.params ; 
    await messages.findByIdAndDelete(id);
    res.redirect('/inbox')
})
app.get('/user' , authenticate , async (req,res) => {
  const user = await  User.findById(req.session.userId) ; 

  res.render('user' , {user  });
})
app.get('/delete-user/:id' ,  authenticate ,  async(req,res) => {
    const { id} = req.params; 
    await User.findByIdAndDelete(id);
    res.redirect("/login")
})
// Inbox
app.get('/inbox', authenticate, async (req, res) => {
    try {
        const userId = req.session.userId;

        // Get all messages received by the user
        const inboxMessages = await messages.find({ receiverId: userId })
            .sort({ createdAt: -1 })
            .populate("senderId", "username number email");

        const user = await User.findById(userId);

        res.render("inbox", { message: inboxMessages, user });
    } catch (err) {
        console.log(err);
        res.status(500).send("Server error");
    }
});


// Login
app.get('/login', (req, res) => res.render('login'));

app.post('/login', async (req, res) => {
    const { username, password } = req.body;

    const user = await User.findOne({ username });
    if (!user) return res.send("Invalid username");

    const validPass = await bcrypt.compare(password, user.password);
    if (!validPass) return res.send("Invalid password");

    req.session.userId = user._id;
    res.redirect('/');
});

// Register
app.get('/register', (req, res) => res.render('register'));

app.post('/register', async (req, res) => {
    const { username, number, password } = req.body;

    const exists = await User.findOne({ username });
    if (exists) return res.send("User already exists");

    const hashed = await bcrypt.hash(password, 10);

    const user = new User({
        username,
        number,
        password: hashed
    });

    await user.save();
    res.redirect('/login');
});

// Dashboard
app.get('/dashboard', authenticate, async (req, res) => {
       // 🔔 Unread notifications
    const notifications = await messages.find({
      receiver: req.session.userId,
      isRead: false,
    }).populate("senderId", "username");
    const user = await User.findById(req.session.userId);
    const friends = await frenzy.find({ userId: req.session.userId });

    res.render('dash', { freinds: friends,notifications, user });
});

// Add friend
app.get('/freind/:id/:name/:number', authenticate, async (req, res) => {
    const { id, name, number } = req.params;

    await frenzy.create({
        userId: req.session.userId,
        username: name,
        number,
        freindId: id
    });

    res.redirect('/dashboard');
});

// Remove friend
app.get('/remove/:id', authenticate, async (req, res) => {
    await frenzy.findByIdAndDelete(req.params.id);
    res.redirect('/dashboard');
});

// Chat page
app.get('/chat/:id', authenticate, async (req, res) => {
    const otherUser = await User.findById(req.params.id);
    const user = await User.findById(req.session.userId);

    const message = await messages.find({
        $or: [
            { senderId: req.session.userId, receiverId: req.params.id },
            { senderId: req.params.id, receiverId: req.session.userId }
        ]
    }).populate("senderId")
      .sort({ createdAt: 1 });
      await messages.updateMany(
  { receiver: req.session.userId, isRead: false },
  { $set: { isRead: true } })

    res.render('chat', {
        otherUser,
        user,
        message,
        loggedInUser: user,
        profileUser: user
    });
});

// Old POST message (kept for safety)
app.post('/chat/:id', authenticate, async (req, res) => {
    await messages.create({
        senderId: req.session.userId,
        receiverId: req.params.id,
        content: req.body.content
    });

    res.redirect(`/chat/${req.params.id}`);
});

// -------------------- SOCKET.IO --------------------
io.on('connection', socket => {
    console.log("User connected:", socket.id);

    // join user room
    socket.on("join", ({ userId }) => {
        socket.join(userId);
        socket.handshake.session.userId = userId;
        socket.handshake.session.save();
        console.log("Joined room:", userId);
    });

    // send message
    socket.on("chatMessage", async ({ receiverId, content }) => {
        try {
            const senderId = socket.handshake.session.userId;

            const msg = await messages.create({
                senderId,
                receiverId,
                content
            });

            const populated = await msg.populate("senderId");

            // emit to both
            io.to(receiverId).emit("newMessage", populated);
            io.to(senderId).emit("newMessage", populated);

        } catch (err) {
            console.log(err);
            socket.emit("errorMessage", "Could not send message");
        }
    });

});
app.get('/logout' ,  authenticate ,  async(req,res) => {
    req.session.destroy() ; 
    res.redirect('/login')
})

// -------------------- START SERVER --------------------
server.listen(2000, () => console.log("🔥 Server running on 2000"));

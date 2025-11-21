const mongoose =  require('mongoose') ; 


const messages = new mongoose.Schema({
      senderId:   { type: String || mongoose.Schema.Types.ObjectId , ref: 'User', required: true } ,
  receiverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  content:  { type: String, required: true },
  timestamp :  Date , 
    isRead:   { type: Boolean, default: false } // ✅ track read/unread

}) ; 
module.exports = mongoose.model('messages' , messages) ;
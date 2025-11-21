const mongoose = require('mongoose') ; 
const  frenzy = new mongoose.Schema({
    userId: {type: mongoose.Schema.Types.ObjectId , ref : 'User'} , 
    username: String  , 
    number  : String , 
    freindId:String 
})
module.exports = mongoose.model('frenzy' , frenzy) ; 

const mongoose = require('mongoose') ; 
const schema = mongoose.Schema;

const userInfo = new schema({
    username : String , 
    password : String , 
    number: Number
}) ; 

module.exports = mongoose.model('User' ,userInfo) ; 
const express = require("express")
const app =express()
const userModel = require("./models/user")
const postModel = require("./models/post")
const bcrypt = require("bcrypt")
const jwt = require("jsonwebtoken")
const cookieParser = require("cookie-parser")
const path = require("path")
const upload = require("./config/multerconfig")

app.set("view engine","ejs")
app.use(express.static(path.join(__dirname,"public")))  
app.use(express.json())
app.use(express.urlencoded({extended:true}))
app.use(cookieParser())

app.get("/",(req,res)=>{
    res.render("index")
})
app.get("/login",(req,res)=>{
    res.render("login")
})
app.get("/register",(req,res)=>{
    res.render("register")
})

app.post("/register",async (req,res)=>{
    let {username,name,email,age,password}=req.body
    const user = await userModel.findOne({email : email})
    if(user) return res.status(500).send("User Already Registered")

    bcrypt.genSalt(10,(err,salt)=>{
        bcrypt.hash(password,salt,async (err,hash)=>{
            const createdUser = await userModel.create({
                username,
                name,
                email,
                age,
                password:hash,
            })
            // res.send(createdUser)

            let token = jwt.sign({email:email,userid:createdUser._id},"secret")
            res.cookie("token",token)
            res.redirect("/login")
        })
    })

})

app.post("/login",async (req,res)=>{
    let {email,password}=req.body;
    let user = await userModel.findOne({email:email});
    if(!user) return res.send("Something went wrong")
    
    bcrypt.compare(password,user.password,(err,result)=>{
        if(result){
            let token = jwt.sign({email:email,userid:user._id},"secret")
            res.cookie("token",token)
            return res.redirect("/profile")
        }
        else res.send("Something went wrong")
    })
})

app.get("/profile",isLoggedIn,async (req,res)=>{
    let user = await userModel.findOne({email : req.user.email})
    let posts = await postModel.find().populate("user")
    res.render("profile.ejs",{user, posts})
})

app.get("/logout",(req,res)=>{
    res.cookie("token","")
    res.redirect("/")
})

app.post("/post",isLoggedIn,async (req,res)=>{
    let postData = req.body.postData;
    let user = await userModel.findOne({email : req.user.email})
    let post = await postModel.create({
        user : user._id,
        content : postData 
    })
    user.posts.push(post._id)
    await user.save()
    res.redirect('/profile')
})

app.get("/like/:postId",isLoggedIn,async (req,res)=>{
    let post = await postModel.findOne({ _id : req.params.postId }).populate("user")
    if(post.likes.indexOf(req.user.userid)===-1){
            post.likes.push(req.user.userid);
    }
    else{
        post.likes.splice(post.likes.indexOf(req.user.userid),1)
    }
    await post.save()
    res.redirect("/profile")
})

app.get("/edit/:postId",isLoggedIn,async (req,res)=>{
    let post = await postModel.findOne({_id : req.params.postId}).populate("user")
    res.render("edit",{post})
})

app.post("/update/:postId",isLoggedIn,async (req,res)=>{
    let content = req.body.postData
    let post = await postModel.findOne({_id : req.params.postId})
    if(post.user.toString() !== req.user.userid.toString()) return res.redirect("/warn")
    let updatedPost = await postModel.findOneAndUpdate({_id : req.params.postId},{content : content},{new : true})
    res.redirect("/profile")
})

app.get("/warn",(req,res)=>{
    res.render("warn")
})

app.get("/profile/profilepic",(req,res)=>{
    res.render("profilepic")
})

app.post("/upload",isLoggedIn,upload.single("image"),async (req,res)=>{
    let user = await userModel.findOne({email : req.user.email}) 
    user.profileImg = req.file.filename;
    await user.save()
    res.redirect("/profile")
})

function isLoggedIn(req,res,next){
    if(req.cookies.token==="") res.redirect("/login")
    else {
        let data = jwt.verify(req.cookies.token,"secret")
        req.user = data;
        next()
    }
}

app.listen(3000)
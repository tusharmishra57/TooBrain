import express from "express";
import mongoose from "mongoose";
import {z} from "zod";
import {UserModel} from "./db.js";
import {ContentModel} from "./db.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import {UserMiddleware} from "./middlewares/userMiddleware.ts"
import {MONGO_URL} from ""
import cors from "cors"

const JWT_SECRET = "abc123"

const app = express();
app.use(express.json());
app.use(cors());

app.post("/signup", async function(req, res){

    const {username, password} = req.body

    const requireBody = z.object({
        username: z.string().max(50).min(5),
        password: z.string().min(6).max(50)
    })

    const parsedData = requireBody.safeParse(req.body);
    if(!parsedData.success){
        res.json({
            msg: "incorrect credentials",
            error: parsedData.error
        })
        return;
    }

    try{
        const hashedPassword = bcrypt.hash(password, 5);

        await UserModel.create({
            username: username,
            password: hashedPassword
        })  
        res.json({
            msg: "User signed up"
        })
    }
    catch(e)
    {
        res.status(500).json({
            msg: "error while storing in the database"
        })
        return;
    }
    
})

app.post("/signin", async function(req, res){
    const {username, password} = req.body;

    const userCheck = await UserModel.findOne({
        username
    })

    if(!userCheck){
        res.json({
            msg: "username does not exist",
        })
        return;
    }

    const passwordCheck = await bcrypt.compare(password, userCheck.password);

    if(!passwordCheck){
        res.status(403).json({
            msg: "incorrect password",
        })
        return
    }

    const token = jwt.sign({
            userId: userCheck._id
        }, JWT_SECRET)

    res.json({
        token: token,
        msg: "user Signed In"
    })
})

app.post("/AddContent", UserMiddleware, async function(req, res){
    const userId = req.userId;

    const {link, type, title, tags} = req.body;

    try{
        await ContentModel.create({
            link: link, 
            type: type,
            title: title,
            tags: tags,
            userId: userId
        })
        res.json({
            msg: "content added"
        })
    }
    catch(e){
        res.json({
            error: e
        })
    }
    
})

app.get("/content", UserMiddleware, async function (req, res){
    const userId = req.userId;
    const content = await ContentModel.find({
        userId: userId
    }).populate("userId")


    res.json({
        content
    })

})

app.delete("content", UserMiddleware, async (req, res) => {
    const contentId = req.body.contentId;

    await ContentModel.deleteMany({
        contentId,
        userId: req.userId
    })

    res.json({
        message: "Deleted"
    })
})

const main = ()=>{
    mongoose.connect(MONGO_URL)
    app.listen(3000)
}

main();

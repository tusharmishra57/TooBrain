import { type Request, type Response, type NextFunction } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
const JWT_SECRET = "abc123";

export const UserMiddleware =(req: Request, res: Response, next: NextFunction)=>{
    const token = req.headers.token;

    try{
        const verify = jwt.verify(token as string, JWT_SECRET)


        if(verify){
           if(typeof verify === "string"){
                res.json({
                    msg: "invalid token"
                })
                return
            }

            req.userId = (verify as JwtPayload).userId
            next();
        }

        else{
            res.json({
                msg: "Please signin again"
            })
            return
        }
    }
    catch(e){
        res.json({
            error: e
        })
    }
    
}
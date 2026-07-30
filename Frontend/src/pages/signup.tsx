import { useRef } from "react";
import { Button } from "../components/Button"
import { Input } from "../components/Input"
import { SignupIcon } from "../icons/SignupIcon"
import axios from "axios";
import { Backend_URL } from "../config";
import { useNavigate } from "react-router-dom";
export const Signup = () =>{

    async function Signup() {
        const username = usernameRef.current?.value;
        const password = passwordRef.current?.value;
        const navigate = useNavigate();

        await axios.post(`${Backend_URL}/signup`, {
            username: username, 
            password: password
        })
        alert("You are signed up");
        navigate("/signup")
    }

    const usernameRef = useRef();
    const passwordRef = useRef();

    return <div className="flex justify-center items-center bg-slate-500 h-screen w-screen">
        <div className="bg-gray-400 p-6 rounded-2xl shadow-2xl hover:scale-110 transition-all duration-500">
            <div className="flex justify-start gap-2 pb-4">
                <SignupIcon/>
                <p >Signup</p>
            </div>
            
            <div className="flex flex-col gap-4 justify-center items-center ">
                <Input placeholder="  Username" reference = {usernameRef} />
                <Input placeholder = "  Password" reference = {passwordRef}/>
            </div>

            <div className="flex justify-center m-4 ">
                <Button variant = "primary" text="Signup" onClick = {Signup}/>
            </div>
        </div>
    </div>
}
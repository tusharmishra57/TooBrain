import { Button } from "../components/Button"
import { SigninIcon } from "../icons/SigninIcon"
import { Input } from "../components/Input"
import { useRef } from "react"
import axios from "axios"
import { Backend_URL } from "../config"
import { useNavigate } from "react-router-dom"
export const Signin = () =>{

        const usernameRef = useRef();
        const passwordRef = useRef();
        const navigate = useNavigate();

        async function Signin() {
            const username = usernameRef.current?.value;
            const password = passwordRef.current?.value;

            const response = await axios.post(`${Backend_URL}/signin`, {
                    username: username, 
                    password: password
                
            })
            const jwt = response.data.token;
            localStorage.setItem("token", jwt);
            navigate("/dashboard")
    }

    return <div className="flex justify-center items-center bg-slate-500 h-screen w-screen">
        <div className="bg-gray-400 p-6 rounded-2xl shadow-2xl hover:scale-110 transition-all duration-500">
            <div className="flex justify-start gap-2 pb-4">
                <SigninIcon/>
                <p >Signin</p>
            </div>
            
            <div className="flex flex-col gap-4 justify-center items-center ">
                <Input placeholder="  Username" reference={usernameRef}/>
                <Input placeholder="  Password" reference={passwordRef}/>
            </div>

            <div className="flex justify-center m-4 ">
                <Button variant = "primary" text="Signin" onClick={Signin}/>
            </div>
        </div>
    </div>
}
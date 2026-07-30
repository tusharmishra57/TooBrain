export const Input = ({placeholder, reference}: {placeholder: string; reference: any}) =>{
    <div>
        <input placeholder = {placeholder} ref={reference} type = "text" className = "bg-purple-200 rounded-lg shadow-xl h-[30px] w-[200px]"/>
    </div>
}
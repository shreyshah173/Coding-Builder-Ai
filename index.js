import { GoogleGenAI } from "@google/genai";
import { exec } from "child_process";
import readlineSync from "readline-sync";
import { promisify } from "util";
import os from "os";
import 'dotenv/config';
import random from "random";

const keys = [process.env.apiKey1, process.env.apiKey2, process.env.apiKey3]
const number = random.int(0, 2)

const apiKey = keys[number]

const platform = os.platform()
const asyncExecute = promisify(exec);
const ai = new GoogleGenAI({ apiKey: apiKey });
const History = [];


async function executeCommand({ command }) {
    try {
        const { stdout, stderr } = await asyncExecute(command)
        if (stderr) {
            return `${stderr}`;
        }
        return 'Success' + stdout;
    }
    catch (error) {
        return `Error: ${error}`
    }
}

const executeCommandDecl = {
    name: "executeCommand",
    description: "Execute a single terminal/shell command. A command to create, write, delete, edit a file or folder.",
    parameters: {
        type: 'OBJECT',
        properties: {
            command: {
                type: 'STRING',
                description: 'It will be the single line terminal command to be executed. For example mkdir Folder Name, etc..'
            }
        },
        required: ['command']
    }
}

const availableTools = {
    executeCommand
}

async function RunAgent(userProblem) {
    History.push({
        role: 'user',
        parts: [{ text: userProblem }]
    });

    while (true) {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: History,
            config: {
                systemInstruction: `You are an Website builder expert. You have to create the frontend of the website by analysing the user Input.
                    You have access of tool, which can run or execute any shell or terminal command.
                    
                    Current user operation system is: ${platform}
                    Give command to the user according to its operating system support.


                    <-- What is your job -->
                    1: Analyse the user query to see what type of website the want to build
                    2: Give them command one by one , step by step
                    3: Use available tool executeCommand

                    // Now you can give them command in following below
                    1: First create a folder, Ex: mkdir "projectname"
                    2: Inside the folder, create index.html , Ex: touch "projectname/index.html"
                    3: Then create style.css same as above
                    4: Then create script.js
                    5: Then write a code in html file

                    You have to provide the terminal or shell command to user, they will directly execute it, Do not provide any preamble in the response only provide the needed commands.` ,
                tools: [{
                    functionDeclarations: [executeCommandDecl],
                }],
            }
        });
        if (response.functionCalls && response.functionCalls.length > 0) {
            console.log('YESSSSS')
            const { name, args } = response.functionCalls[0];
            const funcCall = availableTools[name];
            const result = await funcCall(args);
            const funcResponsPart = {
                name: name,
                response: {
                    result: result
                }
            }

            History.push({
                role: "model",
                parts: [
                    {
                        functionCall: response.functionCalls[0],

                    }
                ]
            });

            History.push({
                role: "user",
                parts: [{
                    functionResponse: funcResponsPart
                }],

            })
        }
        else {
            History.push({
                role: 'model',
                parts: [{ text: response.text }]
            })
            // console.log(response.text)
            break;
        }

    }
}


async function main() {
    console.log('start');
    const userProblem = readlineSync.question('What are we building today');
    await RunAgent(userProblem);
    main()
}

main()
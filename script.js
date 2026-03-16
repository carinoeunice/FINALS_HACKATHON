let studentScore = 0
let programHeadScore = 0
let deanScore = 0

function addEvaluation(){

let role = document.getElementById("role").value
let score = parseFloat(document.getElementById("score").value)

if(role === "student"){
studentScore = score
}

if(role === "programhead"){
programHeadScore = score
}

if(role === "dean"){
deanScore = score
}

calculateFinal()

}

function calculateFinal(){

let finalScore =
(studentScore * 0.50) +
(programHeadScore * 0.30) +
(deanScore * 0.20)

document.getElementById("output").innerHTML =
"Final Composite Score: " + finalScore.toFixed(2)

}
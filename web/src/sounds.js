// Only the quiet workshop and hoofbeat accents are synthesized here.
export function track(kind,random=Math.random){
 const rate=22050,length=Math.round((6+random()*3)*rate)
 const data=new Float32Array(length),tau=Math.PI*2
 function note(at,duration,freq,volume,decay,glide=0,noise=0){
  const start=Math.floor(at*rate)
  for(let j=0;j<duration*rate;j++){
   const u=j/(duration*rate),env=Math.min(1,j/85)*(1-u)**decay
   const phase=tau*freq*(1+glide*u)*j/rate
   data[(start+j)%length]+=volume*env*(Math.sin(phase)+noise*(random()-.5))
  }
 }
 const [freq,ratio,duration,volume,noise]={
  hooves:[106,2.47,.077,.17,.84],wood:[236,1.63,.109,.13,1.32],forge:[564,2.67,.48,.076,.38],
  china:[1360,1.81,.23,.052,.22],silver:[2015,1.49,.32,.044,.11]
 }[kind]
 for(let at=.2;at<length/rate;at+=kind==='hooves'?.74:1.39+random()*1.88){
  for(const delay of kind==='hooves'?[0,.105,.338,.465]:[0,.087+random()*.21]){
   const f=freq*(.87+random()*.3),v=volume*(.48+random()*.52)
   note(at+delay,duration,f,v,4,0,noise)
   note(at+delay,duration*.47,f*ratio,v*.62,4)
  }
 }
 const fade=rate*.02
 for(let i=0;i<fade;i++){data[i]*=i/fade;data[length-1-i]*=i/fade}
 return {data,rate}
}

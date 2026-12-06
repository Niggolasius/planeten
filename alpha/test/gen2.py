import sys
h=open('/mnt/project-files/alpha/dist/planeten-alpha.html').read()
name,code=sys.argv[1],sys.argv[2]
t=h.replace('<script>\nGame.load(); UI.init();\n</script>','<script>try{localStorage.clear()}catch(e){}\nGame.load(); UI.init();\n</script><script>addEventListener("error",e=>console.log("UNCAUGHT "+e.message+" "+e.lineno));setTimeout(()=>{'+code+'},800);</script>')
open(name+'.html','w').write(t)

#!/bin/bash
# usage: run.sh name 'js code' [budget]
python3 /tmp/t/gen2.py "$1" "window.__errs=[];addEventListener('error',e=>{window.__errs.push(e.message);document.title='ERR '+e.message});$2;setTimeout(()=>{const d=document.createElement('pre');d.id='errout';d.textContent='ERRS:'+JSON.stringify(window.__errs);document.body.append(d)},${4:-3000})"
timeout 90 google-chrome --headless=new --no-sandbox --use-gl=swiftshader --enable-unsafe-swiftshader --window-size=1280,800 --virtual-time-budget=${3:-8000} --screenshot=/tmp/t/$1.png file:///tmp/t/$1.html 2>/dev/null >/dev/null
timeout 90 google-chrome --headless=new --no-sandbox --use-gl=swiftshader --enable-unsafe-swiftshader --window-size=1280,800 --virtual-time-budget=${3:-8000} --dump-dom file:///tmp/t/$1.html 2>/dev/null | grep -o 'ERRS:[^<]*\|<title>[^<]*' | head -3

import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({root:'club',publicDir:'static',plugins:[react()],build:{outDir:'../club-dist',emptyOutDir:true}})

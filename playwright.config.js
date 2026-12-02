import { defineConfig } from '@playwright/test';
export default defineConfig({testDir:'./tests',use:{baseURL:'http://127.0.0.1:3000',viewport:{width:1440,height:1080},launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}},webServer:{command:'npm start',url:'http://127.0.0.1:3000',reuseExistingServer:true},reporter:'list'});

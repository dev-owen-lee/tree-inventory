## Maple Grove Permaculture Web Portal

store-data json is no longer used, the data now comes from the google sheet.

## Running Project:

1. cd tree-inventory-src
2. npm install
3. cd ..
4. npm run postinstall
5. npm start

## Deploying

-- in tree-inventory-src
npm run build
vercel --prod

-- in tree-inventory  
heroku login  
heroku auth:token  
git add \*  
git commit -m "message"  
git push https://heroku:<token>@git.heroku.com/tree-inventory-backend.git main

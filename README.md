# Instructions:

1) Clone repo
2) run `cd industrial-project`
3) run `npm install`
4) Create `data` -directory into project root (store samples here)

Start with `npm run dev` on root dir

All the 'backend code' should go to `src/scripts` -directory. <br> <br>
Frontend code, like React components, css files etc. should be organized into logical directories inside `src`.<br><br>

Tests and experiments that do not require GUI can be stored into `src/playground`

## Converting CSV files to CDAT: 

The application processes files in the .cdat file format. The repo comes with a `csv -> cdat` conversion tool that can be used to convert CSV (.csv) files into the CDAT (.cdat) files using a command-line script.  

1) Open the terminal and navigate to the project root directory
2) Install the required dependencies (if not done already) `npm install`
3) Run the conversion using the following command: `npm run convert -- <input filepath.csv> [output filepath.cdat]`
4) The converted file can be loaded using the `UPLOAD CDAT` labeled button
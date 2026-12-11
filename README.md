# weatherplanner

weatherplanner is an application used intended for displaying the weather for multiple locations for specified periods of time!

weatherplanner can be used for...
- planning hikes: weather in your area and at your trail
- planning travel trips: weather in your area and a different country

# target browsers

weatherplanner is designed for desktop viewing. the website has not been designed with mobile in mind, and it has not been tested outside of the chrome browser. 

# developer manual

## installation
**pre-requisites**: node,js, npm, and a [supabase account](https://supabase.com/)

1. clone the repository: 'git clone https://github.com/Iuumi/weatherplanner.git'
2. create your .env file in your project root with the following:
'''
   SUPABASE_URL= (insert here)
   SUPABASE_KEY= (insert here)
'''

## known bugs
- plans are added into one database, so right now this site is best run locally

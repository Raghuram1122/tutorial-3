const express = require('express')
const {open} = require('sqlite')
const sqlite3 = require('sqlite3')
const path = require('path')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const dbpath = path.join(__dirname, 'covid19IndiaPortal.db')
const app = express()
app.use(express.json())
let db = null

const initillizateDbAndServer = async () => {
  try {
    db = await open({
      filename: dbpath,
      driver: sqlite3.Database,
    })
    app.listen(3000, () => {
      console.log('Server Running At http://localhost:3000/')
    })
  } catch (e) {
    console.log(`DB ERROR : ${e.message}`)
    process.exit(1)
  }
}
initillizateDbAndServer()

const authenticationToken = (request, response, next) => {
  let jwtToken
  const authHeader = request.headers['authorization']
  if (authHeader !== undefined) {
    jwtToken = authHeader.split(' ')[1]
  }
  if (jwtToken === undefined) {
    response.status(401)
    response.send('Invalid JWT Token')
  } else {
    jwt.verify(jwtToken, 'manchiganti', async (error, payload) => {
      if (error) {
        response.status(401)
        response.send('Invalid JWT Token')
      } else {
        request.username = payload.username
        next()
      }
    })
  }
}
//API 1: LOGIN USER
app.post('/login/', async (request, response) => {
  const {username, password} = request.body
  const selectQuery = `
    SELECT 
        *
    FROM
        user
    WHERE 
        username = '${username}';`
  const loginUser = await db.get(selectQuery)

  if (loginUser === undefined) {
    response.status(400)
    response.send('Invalid user')
  }
   else {
    const isPassMatch = await bcrypt.compare(password, loginUser.password)
    if (!isPassMatch) {
      response.status(400);
      response.send("Invalid password")
      return
    } 
    if (isPassMatch === true) {
      const payload = {username: username}
      const jwtToken = jwt.sign(payload, 'manchiganti')
      response.send({jwtToken})
    } else {
      response.status(400)
      response.send('Invalid Access Token')
    }
  }
})

//API2 : RETURN ALL STATES USING GET METHOD

app.get('/states/', authenticationToken, async (request, response) => {
  const selectQuery = `
  SELECT
    state_id AS stateId,
    state_name AS stateName,
    population
  FROM
    state;`
  const dbResponse = await db.all(selectQuery)
  response.send(dbResponse)
})

//API3 : GET METHOD USED RETURN STATE

app.get('/states/:stateId/', authenticationToken, async (request, response) => {
  const {stateId} = request.params
  const stateQuery = `
  SELECT 
    state_id AS stateId,
    state_name AS stateName,
    population
  FROM
    state
  WHERE 
    state_id = ${stateId};`
  const dbStateResponse = await db.get(stateQuery)
  response.send(dbStateResponse)
})

//API4: POST METHOD

app.post('/districts/', authenticationToken, async (request, response) => {
  const districtdetails = request.body
  const {districtId} = request.params
  const {districtName, stateId, cases, cured, active, deaths} = districtdetails
  const districtQuery = `
  INSERT INTO 
    district (district_name, state_id, cases, cured, active, deaths)
  VALUES (
    '${districtName}',
    ${stateId},
    ${cases},
    ${cured},
    ${active},
    ${deaths}
  );`
  await db.run(districtQuery)
  response.send('District Successfully Added')
})

//API5 : GET METHOD USING DISTRICT ID

app.get(
  '/districts/:districtId/',
  authenticationToken,
  async (request, response) => {
    const {districtId} = request.params
    const districtQuery = `
  SELECT 
    district_id AS districtId,
    district_name AS districtName,
    state_id AS stateId,
    cases,
    cured,
    active,
    deaths
  FROM
    district
  WHERE 
    district_id = ${districtId};`
    const dbResponse = await db.get(districtQuery)
    response.send(dbResponse)
  },
)

//API6 : DELETE METHOD

app.delete(
  '/districts/:districtId/',
  authenticationToken,
  async (request, response) => {
    const {districtId} = request.params
    const deleteDistrictQuery = `
  DELETE FROM 
    district
  WHERE district_id = ${districtId};`
    await db.run(deleteDistrictQuery)
    response.send('District Removed')
  },
)

//API7 : PUT METHOD USING DISTRICT ID
app.put(
  '/districts/:districtId/',
  authenticationToken,
  async (request, response) => {
    const {districtId} = request.params
    const {districtName, stateId, cases, cured, active, deaths} = request.body
    const updatedQuery = `
  UPDATE
    district
  SET
    district_name = '${districtName}',
    state_id = ${stateId},
    cases = ${cases},
    cured = ${cured},
    active = ${active},
    deaths = ${deaths}
  WHERE 
    district_id = ${districtId};`
    await db.run(updatedQuery)
    response.send('District Details Updated')
  },
)

//API8 : GET METHOD

app.get(
  '/states/:stateId/stats/',
  authenticationToken,
  async (request, response) => {
    const {stateId} = request.params
    const totalQuery = `
  SELECT 
    SUM(cases) AS totalCases,
    SUM(cured) AS totalCured,
    SUM(active) AS totalActive,
    SUM(deaths) AS totalDeaths
  FROM
    district
  WHERE 
    state_id = ${stateId};`
    const dbTotalResponse = await db.get(totalQuery)
    response.send(dbTotalResponse)
  },
)

module.exports = app

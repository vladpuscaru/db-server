# Setup

## Install Prerequisites

- Node.js v22
- npm
- PostgreSQL

## Create DB, Schema, and Insert initial dummy data

```
createdb {{db-name}}
psql -U postgres -d {{db-name}} -f src/db/schema.sql
psql -U postgres -d {{db-name}} -f __tests__/queries/dummy_data.sql
```

## Modify .env
```
PORT=3000
DATABASE_URL={{db-name}}
```

## Run App
```
npm install
npm run dev
```

## Call API
Feel free to use the included `api.postman_collection.json`

# Thought Process

I spent roughly 4 hours on the assignment and I tried to dedicate most of the time to the schema design.
- First, I decided on the PostgreSQL database. I knew I wanted an SQL-based db because I had to deal with aggregations and I chose PostgreSQL because I am familiar with it and it checks the requirements I had in mind: SQL-based, efficient joins, possiblity of creating indices (even though I didn't end up creating one in the end).
- After that, I spend most of the time designing a schema that was optimized for READ. The solution I ended up with is not complicated, and it accepts more complex write methods in the favour of very fast access for common read methods.
- After designing the schema, I spent the last hour or so writing the api code and the SQL queries. I did use ChatGPT to help with generating the queries.
- Finally, I wrote this README.md

The general idea is that I treated the assignment more as a database design and query assignment, rather than an API, production application assignment (this is what I understood from the requirements at least).
For a more production-ready version, I would definitely add the following:
- Input sanitization. At the moment the code is possibly prone to sql injection attacks, among others.
- Authentication and authorization of the endpoints.
- Unit tests + integration tests + performance tests.

In the same time, I do believe there might be nicer, more optimised solutions (schema design) that would also accommodate for easier write methods. So I would spend a bit more time analysing and researching existing approaches (I would maybe look into Google Drive architecture). 

<hr/>
Key Design Considerations

- <strong>Global Sharing Logic</strong><br/>
Design your schema to avoid double-counting users who have access through both
direct and group-based sharing when the resource is also shared globally.
- <strong>Efficient Access Queries</strong><br/> Optimize for performance in common access-check queries.

- <strong>Edge Cases</strong><br/>
Be mindful of overlaps, such as users who are both directly listed and part of a group for
the same resource.

<img src="schema.png"/>

Having these requirements in mind, I decided to introduce the **Resources_Effective_Access** table, which
represents a trade-off between READ performance and WRITE performance (also time vs. space complexity). Effectively, 
I do access queries faster while increasing the complexity on write.

Important Note: This table contains records ONLY for resources shared directly or by group. 'everyone' shared do not have a record

With this table, the following operations must be paid attention to:
- Adding a user to a group
  - A record for each resource the group has access to must be added on **Resource_Effective_Access** as well. (ON CONFLICT DO NOTHING can be used when user already have access)
- Removing a user from a group
  - If record with user_id and entity = 'user' DOESN'T exist in **Resources_Access**, proceed to to remove record from **Resource_Effective_Access** with user_id ( Basically: Remove the record with user_id from **Resource_Effective_Access** only if user does not have direct access or through other group.)
- Removing a 'user' access from a resource
  - For all groups that the user belongs to (records in **Users_Groups** where user_id), check if the record has access to the resource (There is at least one record in **Resource_Access** where group_id)
  - If no group is found, remove the record with user_id from **Resources_Effective_Access**
- Removing a 'group' access from a resource
  - Check if user has direct access (record with user_id in **Resources_Access**)
  - For all groups that the user belongs to (records in **Users_Groups** where user_id), check if the record has access to the resource (There is at least one record in **Resource_Access** where group_id)
  - If none of the above, remove the record with user_id from **Resources_Effective_Access**
- Deleting a group
  - Same as removing a 'group' access from a resource
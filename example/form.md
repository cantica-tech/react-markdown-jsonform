# Registration

Tell us *who* you are.
Your name needs **at least 3 characters**:

<!-- {"path": "#/name"} -->

## Personal details

| Question            | Answer                                     |
| ------------------- | ------------------------------------------ |
| How old are you?    | <!-- {"path": "#/personalData/age"} -->    |
| How tall are you?   | <!-- {"path": "#/personalData/height"} --> |
| When were you born? | <!-- {"path": "#/birthDate"} -->           |
| Where are you from? | <!-- {"path": "#/nationality"} -->         |

## Work and food

* What do you do? <!-- {"path": "#/occupation"} -->
* Anything we should know for lunch? <!-- {"path": "#/vegetarian"} -->

## Anything else

These fields are not in `schema.json`: the document defines them.

* How did you hear about us? <!-- {"path": "#/referral", "schema": {"type": "string", "title": "Source", "enum": ["Friend", "Search", "Event", "Other"]}, "required": true} -->
* Anything for the organizers? <!-- {"path": "#/comments", "schema": {"type": "string", "title": "Comments", "maxLength": 200}, "options": {"multi": true}} -->

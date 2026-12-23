## By representation

| representation | passed | first try | mean checks | scene tokens | guide tokens | agent tokens |
|---|---|---|---|---|---|---|
| decimal | 12/12 | 9/12 | 1.3 | 205 | 172 | 46,806 |
| frame-decimal | 12/12 | 11/12 | 1.3 | 247 | 288 | 46,852 |
| relational | 11/12 | 10/12 | 1.5 | 203 | 352 | 51,352 |
| tree | 17/18 | 17/18 | 1.2 | 197 | 522 | 49,466 |

## By feedback

| representation / feedback | passed | first try | mean checks | scene tokens | guide tokens | agent tokens |
|---|---|---|---|---|---|---|
| decimal / code | 6/6 | 5/6 | 1.3 | 205 | 172 | 46,930 |
| decimal / render | 6/6 | 4/6 | 1.3 | 205 | 172 | 46,683 |
| frame-decimal / code | 6/6 | 5/6 | 1.5 | 247 | 288 | 47,553 |
| frame-decimal / render | 6/6 | 6/6 | 1.0 | 247 | 288 | 46,152 |
| relational / code | 5/6 | 4/6 | 2.0 | 203 | 352 | 56,660 |
| relational / render | 6/6 | 6/6 | 1.0 | 203 | 352 | 46,045 |
| tree / code | 5/6 | 5/6 | 1.7 | 197 | 522 | 50,907 |
| tree / render | 6/6 | 6/6 | 1.0 | 197 | 522 | 48,289 |
| tree / sheet | 6/6 | 6/6 | 1.0 | 197 | 522 | 49,202 |

## Checks to pass (x = failed)

| task | decimal / code | decimal / render | frame-decimal / code | frame-decimal / render | relational / code | relational / render | tree / code | tree / render | tree / sheet |
|---|---|---|---|---|---|---|---|---|---|
| ball-on-table | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| balloon-third | 3 | 2 | 4 | 1 | 1 | 1 | x | 1 | 1 |
| box-on-crate | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| match-table | 1 | 1 | 1 | 1 | 3 | 1 | 1 | 1 | 1 |
| match-yard | 1 | 2 | 1 | 1 | x | 1 | 1 | 1 | 1 |
| nudge-left | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |

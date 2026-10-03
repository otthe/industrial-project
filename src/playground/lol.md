```
                    ┌─────────────────────┐
                    │   value <= 699 ?    │
                    └──────────┬──────────┘
                               │
                       yes     │     no
                        ↓      │      ↓
                    baseline  │   EVENT CANDIDATE
                               │      │
                               │      ↓
                               │   buffer samples
                               │      │
                               │      ↓
                               │   signal rises
                               │      │
                               │      ↓
                               │   signal falls
                               │      │
                               │      ↓
                               │   peak confirmed
                               │      │
                               │      ↓
                               │   write buffered
                               │   samples + peak
                               │      │
                               │      ↓
                               │   continue until
                               │   baseline returns

```
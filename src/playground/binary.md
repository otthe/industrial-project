```
3434433,565,466
3434434,543,655
3434435,100,200
3434440,500,600
3434500,123,456

```

becomes:
```
index:       3434433, 1, 1, 5, 60
channel 1:   565,     543, 100, 500, 123
channel 2:   466,     655, 200, 600, 456
```

```
header
    magic
    version
    record_count
    ...

records
    first_index: uint64
    delta_index: varint
    channel1: uint16
    channel2: uint16
    delta_index: varint
    channel1: uint16
    channel2: uint16
    ...
```

```
3434433, 565, 466
      1, 543, 655
      1, 100, 200
      5, 500, 600
     60, 123, 456
```

BLOCKS:
"Use something like 4096–16384 records per block:"
```
HEADER

BLOCK
    first_index
    record_count
    encoded data

BLOCK
    first_index
    record_count
    encoded data

...

FOOTER / BLOCK INDEX
```
""Give me the values around index 3,434,500""
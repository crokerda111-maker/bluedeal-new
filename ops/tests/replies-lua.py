"""Run one real Redis Lua script against a disposable in-memory command fixture."""
import json
import sys

from lupa.lua51 import LuaRuntime, lua_type

lua = LuaRuntime()
request = json.loads(sys.stdin.buffer.read())
db = request["db"]
expires = request["expires"]


def command(verb, key, *args):
    if verb == "GET":
        return db.get(key, False)
    if verb == "EXISTS":
        return int(key in db)
    if verb == "SET":
        db[key] = str(args[0])
        if len(args) > 1:
            assert args[1] == "EX"
            expires[key] = args[2]
        return "OK"
    if verb == "INCR":
        value = int(db.get(key, 0)) + 1
        db[key] = str(value)
        return value
    if verb == "EXPIRE":
        expires[key] = args[0]
        return 1
    if verb == "DEL":
        return int(db.pop(key, None) is not None)
    if verb == "HGET":
        return db.get(key, {}).get(args[0], False)
    if verb == "HMGET":
        return lua.table_from([db[key].get(field, False) for field in args])
    if verb == "HSET":
        db.setdefault(key, {})[args[0]] = args[1]
        return 1
    if verb == "ZADD":
        db.setdefault(key, {})[args[1]] = int(args[0])
        return 1
    if verb == "ZCARD":
        return len(db.get(key, {}))
    if verb == "ZREVRANGE":
        scores = db.get(key, {})
        ids = sorted(scores, key=lambda item: (scores[item], item), reverse=True)
        return lua.table_from(ids[args[0]:args[1] + 1])
    if verb in ("ZREM", "HDEL"):
        value = db.get(key, {}).pop(args[0], None)
        if not db.get(key):
            db.pop(key, None)
        return int(value is not None)
    raise AssertionError(verb)


_, script, count, *values = request["command"]
scope = lua.globals()
scope.redis = lua.table(call=command)
scope.cjson = lua.table(decode=lambda raw: lua.table_from(json.loads(raw), recursive=True))
scope.KEYS = lua.table_from(values[:count])
scope.ARGV = lua.table_from(list(map(str, values[count:])))
result = lua.execute(script)
if lua_type(result) == "table":
    result = [result[i] for i in range(1, len(result) + 1)]
print(json.dumps({"db": db, "expires": expires, "result": result}))


        
        import { Character } from "./character.ts";


        let hero:Character = new Character('勇者', 4, 2, 1)
        let enemy:Character = new Character('敌人', 5, 2, 0)

        let i:number = 1, damage:number
        while (hero.isAlive() && enemy.isAlive()) {
            if (i % 2 === 0) {
                damage = enemy.hit(hero)
                console.log(enemy.name + '打了' + hero.name + damage + '点血，' + hero.name + '还剩' + hero.hp + '点血')
            } else {
                damage = hero.hit(enemy)
                console.log(hero.name + '打了' + enemy.name + damage + '点血，' + enemy.name + '还剩' + enemy.hp + '点血')
            }

            i++

        }

        if (hero.hp > 0) {
            console.log(hero.name + '赢了')
        } else {
            console.log(enemy.name + '赢了')
        }
